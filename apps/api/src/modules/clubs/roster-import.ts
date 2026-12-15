import type { RosterImportMatch, RosterImportRow } from "@myclub/shared";
import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

export type RosterShirtPlayer = RosterImportMatch & {
  status: string;
  createdAt: Date;
};

export type RosterImportPlan = {
  matches: Map<RosterImportRow, RosterShirtPlayer>;
  /** Older players that reuse a shirt number the import is about to update. */
  olderDuplicateIds: string[];
};

/** Newest player for each shirt number wins. Shirt number is the identity; the name is not. */
export function planRosterImport(rows: RosterImportRow[], existing: RosterShirtPlayer[]): RosterImportPlan {
  const byShirt = new Map<number, RosterShirtPlayer[]>();
  for (const player of existing) {
    const list = byShirt.get(player.shirtNumber) ?? [];
    list.push(player);
    byShirt.set(player.shirtNumber, list);
  }

  const newest = new Map<number, RosterShirtPlayer>();
  const olderDuplicateIds: string[] = [];
  for (const [shirtNumber, players] of byShirt) {
    const sorted = [...players].sort((a, b) => {
      const created = b.createdAt.getTime() - a.createdAt.getTime();
      if (created !== 0) return created;
      return b.id.localeCompare(a.id);
    });
    const [keeper, ...older] = sorted;
    if (keeper) newest.set(shirtNumber, keeper);
    for (const player of older) olderDuplicateIds.push(player.id);
  }

  const seen = new Set<number>();
  const matches = new Map<RosterImportRow, RosterShirtPlayer>();
  for (const row of rows) {
    if (row.shirtNumber == null) continue;
    if (seen.has(row.shirtNumber)) {
      throw new BadRequestException(`Keep only one CSV row for shirt number ${row.shirtNumber}.`);
    }
    seen.add(row.shirtNumber);
    const player = newest.get(row.shirtNumber);
    if (player) matches.set(row, player);
  }

  const matchedShirts = new Set([...matches.values()].map((player) => player.shirtNumber));
  return {
    matches,
    olderDuplicateIds: olderDuplicateIds.filter((id) => {
      const player = existing.find((candidate) => candidate.id === id);
      return player != null && matchedShirts.has(player.shirtNumber);
    }),
  };
}

export async function findRosterImportPlan(
  tx: Prisma.TransactionClient,
  clubId: string,
  rows: RosterImportRow[],
): Promise<RosterImportPlan> {
  const numbers = [...new Set(rows.flatMap(({ shirtNumber }) => (shirtNumber == null ? [] : [shirtNumber])))];
  const existing = numbers.length === 0
    ? []
    : await tx.player.findMany({
        where: { clubId, shirtNumber: { in: numbers } },
        select: { id: true, name: true, shirtNumber: true, status: true, createdAt: true },
      });
  return planRosterImport(
    rows,
    existing.flatMap((player) =>
      player.shirtNumber == null
        ? []
        : [{
            id: player.id,
            name: player.name,
            shirtNumber: player.shirtNumber,
            status: player.status,
            createdAt: player.createdAt,
          }],
    ),
  );
}
