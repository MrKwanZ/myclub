import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type CreateAction = "announcement" | "player" | "event" | "transaction" | "equipment" | "injury" | "leave";

type CreateActionsValue = {
  generation: number;
  revision: number;
  request: (action: CreateAction) => void;
  consume: (action: CreateAction) => boolean;
  notifySaved: () => void;
};

const noopConsume = () => false;

const fallback: CreateActionsValue = {
  generation: 0,
  revision: 0,
  request: () => {},
  consume: noopConsume,
  notifySaved: () => {},
};

const CreateActionsContext = createContext<CreateActionsValue>(fallback);

/** Lets the floating add menu open the create form that already lives on a screen. */
export function CreateActionsProvider({ children }: { children: ReactNode }) {
  const pending = useRef<CreateAction | null>(null);
  const [generation, setGeneration] = useState(0);
  const [revision, setRevision] = useState(0);
  const request = useCallback((action: CreateAction) => {
    pending.current = action;
    setGeneration((current) => current + 1);
  }, []);
  const consume = useCallback((action: CreateAction) => {
    if (pending.current !== action) return false;
    pending.current = null;
    return true;
  }, []);
  const notifySaved = useCallback(() => setRevision((current) => current + 1), []);

  const value = useMemo<CreateActionsValue>(
    () => ({ generation, revision, request, consume, notifySaved }),
    [consume, generation, notifySaved, request, revision],
  );

  return <CreateActionsContext.Provider value={value}>{children}</CreateActionsContext.Provider>;
}

export function useCreateActions() {
  return useContext(CreateActionsContext);
}

/** Runs `open` once when the floating menu requests this create action. */
export function useOpenCreate(action: CreateAction, open: () => void) {
  const { generation, consume } = useCreateActions();
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    if (consume(action)) openRef.current();
  }, [action, consume, generation]);
}
