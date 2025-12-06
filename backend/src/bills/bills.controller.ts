
import { Controller, Post, Body, UseGuards, Request, Get, Patch, Param, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { BillsService } from './bills.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { GetBillsFilterDto } from './dto/get-bills-filter.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BillStatus } from '@prisma/client';

@Controller('bills')
@UseGuards(JwtAuthGuard)
export class BillsController {
  constructor(private readonly billsService: BillsService) {}

  @Post()
  async create(@Request() req, @Body() createBillDto: CreateBillDto) {
    return this.billsService.create(req.user.userId, createBillDto);
  }

  @Get()
  async findAll(@Query() filterDto: GetBillsFilterDto) {
    return this.billsService.findAll(filterDto);
  }

  @Post('ocr')
  async scanBill(@Body('image') base64Image: string) {
    return this.billsService.scanBillFromImage(base64Image);
  }

  @Get('export')
  async exportExcel(@Res() res: Response, @Query() filterDto: GetBillsFilterDto) {
    const buffer = await this.billsService.exportBillsToExcel(filterDto);
    
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename=BillFlow_Report.xlsx',
      'Content-Length': buffer.length,
    });

    res.send(buffer);
  }

  @Patch(':id/status')
  async updateStatus(
    @Request() req,
    @Param('id') id: string,
    @Body('status') status: BillStatus
  ) {
    return this.billsService.updateStatus(id, status, req.user.userId);
  }

  @Post(':id/annotate')
  async annotate(
    @Request() req,
    @Param('id') id: string,
    @Body('imageUrl') imageUrl: string 
  ) {
    return this.billsService.annotate(id, imageUrl, req.user.userId);
  }
}
