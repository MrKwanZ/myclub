import { type TransactionWrite, transactionWriteSchema } from "@myclub/shared";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "../../common/guards/auth.guard";
import { ClubManagerGuard } from "../../common/guards/club-manager.guard";
import { ClubMemberGuard } from "../../common/guards/club-member.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { TransactionsService } from "./transactions.service";

@Controller("clubs/:clubId/transactions")
@UseGuards(AuthGuard, ClubMemberGuard, ClubManagerGuard)
export class TransactionsController {
  constructor(
    @Inject(TransactionsService) private readonly transactionsService: TransactionsService,
  ) {}

  @Get()
  listTransactions(@Param("clubId") clubId: string) {
    return this.transactionsService.listTransactions(clubId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createTransaction(
    @Param("clubId") clubId: string,
    @Body(new ZodValidationPipe(transactionWriteSchema)) body: TransactionWrite,
  ) {
    return this.transactionsService.createTransaction(clubId, body);
  }

  @Patch(":transactionId")
  updateTransaction(
    @Param("clubId") clubId: string,
    @Param("transactionId") transactionId: string,
    @Body(new ZodValidationPipe(transactionWriteSchema)) body: TransactionWrite,
  ) {
    return this.transactionsService.updateTransaction(clubId, transactionId, body);
  }

  @Delete(":transactionId")
  deleteTransaction(
    @Param("clubId") clubId: string,
    @Param("transactionId") transactionId: string,
  ) {
    return this.transactionsService.deleteTransaction(clubId, transactionId);
  }
}
