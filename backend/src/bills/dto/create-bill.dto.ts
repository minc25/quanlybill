
export class CreateBillDto {
  carrierName: string;
  packageCount: number;
  note?: string;
  imageUrls: string[]; // Chấp nhận URL hoặc Base64 string
}
