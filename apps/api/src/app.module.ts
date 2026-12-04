import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { AdminModule } from "./modules/admin/admin.module";
import { AuthModule } from "./modules/auth/auth.module";
import { ClubsModule } from "./modules/clubs/clubs.module";
import { EventsModule } from "./modules/events/events.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { MeModule } from "./modules/me/me.module";
import { PlayersModule } from "./modules/players/players.module";
import { TransactionsModule } from "./modules/transactions/transactions.module";
import { PrismaModule } from "./prisma/prisma.module";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    MeModule,
    ClubsModule,
    PlayersModule,
    EventsModule,
    TransactionsModule,
    InventoryModule,
    AdminModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
