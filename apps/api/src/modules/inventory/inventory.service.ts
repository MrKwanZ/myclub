import type { InventoryWrite } from "@myclub/shared";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { inventoryDto } from "../../common/mappers/dto.mappers";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class InventoryService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listInventory(clubId: string) {
    const rows = await this.prisma.inventoryItem.findMany({
      where: { clubId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return { items: rows.map(inventoryDto) };
  }

  async createItem(clubId: string, body: InventoryWrite) {
    const row = await this.prisma.inventoryItem.create({
      data: {
        clubId,
        item: body.item,
        type: body.type,
        quantity: body.quantity,
        notes: body.notes,
      },
    });
    return { item: inventoryDto(row) };
  }

  async updateItem(clubId: string, itemId: string, body: InventoryWrite) {
    const existing = await this.prisma.inventoryItem.findFirst({
      where: { id: itemId, clubId },
    });
    if (!existing) throw new NotFoundException("Equipment not found.");
    const row = await this.prisma.inventoryItem.update({
      where: { id: existing.id },
      data: {
        item: body.item,
        type: body.type,
        quantity: body.quantity,
        notes: body.notes,
      },
    });
    return { item: inventoryDto(row) };
  }

  async deleteItem(clubId: string, itemId: string) {
    const existing = await this.prisma.inventoryItem.findFirst({
      where: { id: itemId, clubId },
    });
    if (!existing) throw new NotFoundException("Equipment not found.");
    await this.prisma.inventoryItem.delete({ where: { id: existing.id } });
    return { ok: true };
  }
}
