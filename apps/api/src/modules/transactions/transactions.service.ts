import type { TransactionWrite } from "@myclub/shared";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { utcDate } from "../../dates";
import { PrismaService } from "../../prisma/prisma.service";
import { clubBalance, transactionDto } from "../../rules";

@Injectable()
export class TransactionsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listTransactions(clubId: string) {
    const [rows, balance] = await Promise.all([
      this.prisma.transaction.findMany({
        where: { clubId },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      clubBalance(clubId, this.prisma),
    ]);
    return { balance, transactions: rows.map(transactionDto) };
  }

  async createTransaction(clubId: string, body: TransactionWrite) {
    const row = await this.prisma.transaction.create({
      data: {
        clubId,
        type: body.type,
        amount: body.amount.toFixed(2),
        date: utcDate(body.date),
        item: body.item,
        notes: body.notes,
      },
    });
    return { transaction: transactionDto(row), balance: await clubBalance(clubId, this.prisma) };
  }

  async updateTransaction(clubId: string, transactionId: string, body: TransactionWrite) {
    const existing = await this.prisma.transaction.findFirst({
      where: { id: transactionId, clubId },
    });
    if (!existing) throw new NotFoundException("Transaction not found.");
    const row = await this.prisma.transaction.update({
      where: { id: existing.id },
      data: {
        type: body.type,
        amount: body.amount.toFixed(2),
        date: utcDate(body.date),
        item: body.item,
        notes: body.notes,
      },
    });
    return { transaction: transactionDto(row), balance: await clubBalance(clubId, this.prisma) };
  }

  async deleteTransaction(clubId: string, transactionId: string) {
    const existing = await this.prisma.transaction.findFirst({
      where: { id: transactionId, clubId },
    });
    if (!existing) throw new NotFoundException("Transaction not found.");
    await this.prisma.transaction.delete({ where: { id: existing.id } });
    return { ok: true, balance: await clubBalance(clubId, this.prisma) };
  }
}
