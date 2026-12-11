import {
  accessibleClubIds,
  managesClub,
  pickClubId,
  roleForClub,
  type AuthUser,
  type ClubSummary,
} from "@myclub/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import { readStored, removeStored, writeStored } from "./storage";

const TOKEN_KEY = "myclub_token";
const CLUB_KEY = "myclub_club";

export interface SessionClubOption {
  clubId: string;
  name: string;
  logoUrl: string;
  role: string;
}

export type SessionValue = {
  ready: boolean;
  token: string | null;
  user: AuthUser | null;
  clubId: string | null;
  role: string | null;
  isManager: boolean;
  isAdmin: boolean;
  clubOptions: SessionClubOption[];
  activeClub: SessionClubOption | null;
  signIn: (token: string, user: AuthUser, preferredClubId?: string | null) => Promise<void>;
  refreshUser: (preferredClubId?: string | null) => Promise<AuthUser | null>;
  signOut: () => Promise<void>;
  setClubId: (clubId: string) => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

function buildClubOptions(user: AuthUser | null): SessionClubOption[] {
  if (!user) return [];
  if (user.isAdmin && user.clubs.length > 0) {
    return user.clubs.map((club: ClubSummary) => ({
      clubId: club.id,
      name: club.name,
      logoUrl: club.logoUrl,
      role: "admin",
    }));
  }
  return user.memberships.map((m) => ({
    clubId: m.clubId,
    name: m.club.name,
    logoUrl: m.club.logoUrl,
    role: m.role,
  }));
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [clubId, setClubIdState] = useState<string | null>(null);

  const apply = useCallback(async (nextToken: string, nextUser: AuthUser, preferred?: string | null) => {
    const nextClub = pickClubId(nextUser, preferred);
    await writeStored(TOKEN_KEY, nextToken);
    if (nextClub) await writeStored(CLUB_KEY, nextClub);
    else await removeStored(CLUB_KEY);
    setToken(nextToken);
    setUser(nextUser);
    setClubIdState(nextClub);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await readStored(TOKEN_KEY);
      const savedClub = await readStored(CLUB_KEY);
      if (!saved) {
        if (!cancelled) setReady(true);
        return;
      }
      try {
        const { user: next } = await api.me(saved);
        if (!cancelled) await apply(saved, next, savedClub);
      } catch {
        await removeStored(TOKEN_KEY);
        if (!cancelled) {
          setToken(null);
          setUser(null);
          setClubIdState(null);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apply]);

  const signIn = useCallback(
    async (nextToken: string, nextUser: AuthUser, preferredClubId?: string | null) => {
      await apply(nextToken, nextUser, preferredClubId ?? clubId);
    },
    [apply, clubId],
  );

  const refreshUser = useCallback(
    async (preferredClubId?: string | null) => {
      if (!token) return null;
      const { user: next } = await api.me(token);
      await apply(token, next, preferredClubId ?? clubId);
      return next;
    },
    [token, clubId, apply],
  );

  const signOut = useCallback(async () => {
    await removeStored(TOKEN_KEY);
    await removeStored(CLUB_KEY);
    setToken(null);
    setUser(null);
    setClubIdState(null);
  }, []);

  const setClubId = useCallback(
    async (next: string) => {
      if (user && !accessibleClubIds(user).includes(next)) return;
      await writeStored(CLUB_KEY, next);
      setClubIdState(next);
    },
    [user],
  );

  const role = user ? roleForClub(user, clubId) : null;
  const isManager = managesClub(role);
  const isAdmin = Boolean(user?.isAdmin);
  const clubOptions = useMemo(() => buildClubOptions(user), [user]);
  const activeClub = useMemo(
    () => clubOptions.find((item) => item.clubId === clubId) ?? null,
    [clubOptions, clubId],
  );

  const value = useMemo<SessionValue>(
    () => ({
      ready,
      token,
      user,
      clubId,
      role,
      isManager,
      isAdmin,
      clubOptions,
      activeClub,
      signIn,
      refreshUser,
      signOut,
      setClubId,
    }),
    [ready, token, user, clubId, role, isManager, isAdmin, clubOptions, activeClub, signIn, refreshUser, signOut, setClubId],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Session missing");
  return value;
}
