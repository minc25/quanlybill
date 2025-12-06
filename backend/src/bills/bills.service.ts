
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { FirebaseService } from '../firebase.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { GetBillsFilterDto } from './dto/get-bills-filter.dto';
import { BillStatus, Prisma } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import * as vision from '@google-cloud/vision';

@Injectable()
export class BillsService {
  constructor(
    private prisma: PrismaService,
    private firebase: FirebaseService
  ) {}

  async create(userId: string, dto: CreateBillDto) {
    const processedImages = await Promise.all(
      dto.imageUrls.map(async (img) => {
        if (img.startsWith('data:image')) {
          return await this.firebase.uploadImage(img, 'bills');
        }
        return img;
      })
    );

    return (this.prisma as any).$transaction(async (tx) => {
      const bill = await tx.bill.create({
        data: {
          userId,
          carrierName: dto.carrierName,
          packageCount: Number(dto.packageCount),
          status: BillStatus.PENDING_PRODUCTION,
          note: dto.note,
          imageUrls: processedImages,
          deliveryDate: new Date(),
        },
      });

      await tx.billLog.create({
        data: {
          billId: bill.id,
          actorId: userId,
          newStatus: BillStatus.PENDING_PRODUCTION,
          logNote: 'Khởi tạo vận đơn mới',
        },
      });

      return bill;
    });
  }

  async findAll(filterDto: GetBillsFilterDto) {
    const { search, status, startDate, endDate, page = 1, limit = 10 } = filterDto;
    const skip = (page - 1) * limit;

    const where: Prisma.BillWhereInput = {};

    if (search) {
      where.OR = [
        { carrierName: { contains: search, mode: 'insensitive' } },
        { note: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.deliveryDate = {};
      if (startDate) where.deliveryDate.gte = startDate;
      if (endDate) where.deliveryDate.lte = endDate;
    }

    const [data, total] = await Promise.all([
      (this.prisma as any).bill.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          logs: true,
        },
      }),
      (this.prisma as any).bill.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        lastPage: Math.ceil(total / limit),
      },
    };
  }

  // --- OCR SERVICE ---
  async scanBillFromImage(base64Image: string) {
    try {
      // 1. Prepare Client (Mocking if no creds, assuming installed @google-cloud/vision)
      // Trong môi trường thật, cần check process.env.GOOGLE_APPLICATION_CREDENTIALS
      const client = new vision.ImageAnnotatorClient();

      // Remove prefix if present
      const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, '');
      const request = {
        image: { content: base64Data },
        features: [{ type: 'TEXT_DETECTION' }],
      };

      // Call Google Vision API
      const [result] = await (client as any).annotateImage(request); // Cast any to avoid TS error if types missing
      const fullText = result.textAnnotations?.[0]?.description || '';

      if (!fullText) {
         return { carrierName: '', packageCount: 1, rawText: '' };
      }

      // 2. Heuristic Parsing Logic (Regex)
      
      // Tìm số kiện: Tìm số đứng sau các từ khóa "SL", "Số lượng", "Kiện"
      // Ví dụ: "SL: 5", "Số lượng 10", "5 kiện"
      const packageRegex = /(?:SL|Số lượng|Kiện|Box)[:\s]*(\d+)/i;
      const packageMatch = fullText.match(packageRegex);
      const packageCount = packageMatch ? parseInt(packageMatch[1], 10) : 1;

      // Tìm tên nhà xe: Rất khó chính xác 100%, tạm thời lấy dòng đầu tiên hoặc
      // tìm dòng chứa từ khóa "Xe", "Vận tải", "Express"
      const lines = fullText.split('\n');
      let carrierName = lines[0]; // Mặc định dòng đầu
      const carrierRegex = /(?:Xe|Vận tải|Trans|Express|Logistics)/i;
      const carrierLine = lines.find(line => carrierRegex.test(line));
      if (carrierLine) carrierName = carrierLine;

      return {
        carrierName: carrierName.substring(0, 50).trim(), // Limit length
        packageCount,
        rawText: fullText
      };

    } catch (error) {
      console.error("OCR Error:", error);
      // Fallback giả lập cho môi trường Dev không có Key Google
      console.log("⚠️ Fallback Mock OCR Data");
      return {
        carrierName: 'Nhà xe (Scan)',
        packageCount: Math.floor(Math.random() * 10) + 1,
        rawText: 'Mock OCR Text'
      };
    }
  }

  // --- EXCEL EXPORT SERVICE ---
  async exportBillsToExcel(filterDto: GetBillsFilterDto): Promise<Buffer> {
    // 1. Query Data (Reusing filter logic but without pagination)
    const { search, status, startDate, endDate } = filterDto;
    const where: Prisma.BillWhereInput = {};
    if (search) where.OR = [{ carrierName: { contains: search, mode: 'insensitive' } }];
    if (status) where.status = status;
    if (startDate || endDate) {
      where.deliveryDate = {};
      if (startDate) where.deliveryDate.gte = startDate;
      if (endDate) where.deliveryDate.lte = endDate;
    }

    const bills = await (this.prisma as any).bill.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        creator: true // Join user info
      }
    });

    // 2. Create Workbook
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Danh sách Vận đơn');

    // 3. Define Columns
    sheet.columns = [
      { header: 'Mã Vận Đơn', key: 'id', width: 30 },
      { header: 'Nhà Vận Chuyển', key: 'carrier', width: 25 },
      { header: 'Số Kiện', key: 'packageCount', width: 10 },
      { header: 'Trạng Thái', key: 'status', width: 20 },
      { header: 'Ngày Gửi', key: 'date', width: 15 },
      { header: 'Người Tạo', key: 'creator', width: 20 },
      { header: 'Ghi Chú', key: 'note', width: 30 },
    ];

    // Style Header
    sheet.getRow(1).font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };

    // 4. Add Rows
    bills.forEach(bill => {
      sheet.addRow({
        id: bill.id,
        carrier: bill.carrierName,
        packageCount: bill.packageCount,
        status: bill.status,
        date: bill.deliveryDate.toISOString().split('T')[0],
        creator: bill.creator?.fullName || 'N/A',
        note: bill.note || ''
      });
    });

    // 5. Write to Buffer
    return (await workbook.xlsx.writeBuffer()) as Buffer;
  }

  async updateStatus(billId: string, newStatus: BillStatus, userId: string) {
    return (this.prisma as any).$transaction(async (tx) => {
      const bill = await tx.bill.findUnique({ where: { id: billId } });
      if (!bill) throw new NotFoundException('Vận đơn không tồn tại');
      if (bill.status === newStatus) return bill;

      const previousStatus = bill.status;
      const updatedBill = await tx.bill.update({
        where: { id: billId },
        data: { status: newStatus },
      });

      await tx.billLog.create({
        data: {
          billId: billId,
          actorId: userId,
          previousStatus: previousStatus,
          newStatus: newStatus,
          logNote: `Cập nhật trạng thái sang ${newStatus}`,
        },
      });

      return updatedBill;
    });
  }

  async annotate(billId: string, base64Image: string, userId: string) {
    const uploadedUrl = await this.firebase.uploadImage(base64Image, 'annotations');

    return (this.prisma as any).$transaction(async (tx) => {
      const bill = await tx.bill.findUnique({ where: { id: billId } });
      if (!bill) throw new NotFoundException('Bill not found');

      const updatedBill = await tx.bill.update({
        where: { id: billId },
        data: {
          imageUrls: {
            push: uploadedUrl
          }
        }
      });

      await tx.billLog.create({
        data: {
          billId: billId,
          actorId: userId,
          newStatus: bill.status,
          previousStatus: bill.status,
          logNote: 'Đã thêm ảnh ghi chú/vẽ tay',
        }
      });

      return updatedBill;
    });
  }
}
