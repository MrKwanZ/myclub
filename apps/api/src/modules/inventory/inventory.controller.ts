import { type InventoryWrite, inventoryWriteSchema } from "@myclub/shared";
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
import { InventoryService } from "./inventory.service";

@Controller("clubs/:clubId/inventory")
@UseGuards(AuthGuard, ClubMemberGuard, ClubManagerGuard)
export class InventoryController {
  constructor(@Inject(InventoryService) private readonly inventoryService: InventoryService) {}

  @Get()
  listInventory(@Param("clubId") clubId: string) {
    return this.inventoryService.listInventory(clubId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createItem(
    @Param("clubId") clubId: string,
    @Body(new ZodValidationPipe(inventoryWriteSchema)) body: InventoryWrite,
  ) {
    return this.inventoryService.createItem(clubId, body);
  }

  @Patch(":itemId")
  updateItem(
    @Param("clubId") clubId: string,
    @Param("itemId") itemId: string,
    @Body(new ZodValidationPipe(inventoryWriteSchema)) body: InventoryWrite,
  ) {
    return this.inventoryService.updateItem(clubId, itemId, body);
  }

  @Delete(":itemId")
  deleteItem(@Param("clubId") clubId: string, @Param("itemId") itemId: string) {
    return this.inventoryService.deleteItem(clubId, itemId);
  }
}
