import { Trans, useLingui } from "@lingui/react/macro";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
  OptionSelect,
  Spinner,
  Textarea,
  toast,
} from "@rakazo/ui-web";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus } from "lucide-react";
import type { FormEvent } from "react";
import { useId, useRef, useState } from "react";
import { Notice } from "../../components/Notice";
import type { Candidate, Profile } from "./candidate-store";
import {
  addInterviewNote,
  candidateProfile,
  createCandidate,
  limits,
  listCandidates,
  moveCandidate,
  noteLimit,
  noteText,
  stages,
} from "./candidate-store";

const boardKey = ["local-candidate-board"] as const;
const dots = ["bg-muted-foreground", "bg-warning", "bg-success", "bg-destructive"];

export function CandidateBoardPage() {
  const { t } = useLingui();
  const cache = useQueryClient();
  const board = useQuery({
    queryKey: boardKey,
    queryFn: listCandidates,
    retry: false,
    refetchOnWindowFocus: "always",
  });
  const [selection, setSelection] = useState<{ id: string } | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const candidates = board.data ?? [];
  const selected =
    typeof selection === "object" && selection
      ? candidates.find((c) => c.id === selection.id)
      : undefined;
  const labels = {
    generated: t`Generated`,
    interviewing: t`Interviewing`,
    hired: t`Hired`,
    fired: t`Fired`,
  };

  async function save(write: () => Promise<Candidate>) {
    if (lock.current) return false;
    lock.current = true;
    setSaving(true);
    try {
      const next = await write();
      await cache.cancelQueries({ queryKey: boardKey });
      cache.setQueryData<Candidate[]>(boardKey, (old = []) =>
        [next, ...old.filter((c) => c.id !== next.id)].sort((a, b) => b.createdAt - a.createdAt),
      );
      void cache.invalidateQueries({ queryKey: boardKey });
      toast.success(t`Saved`);
      return true;
    } catch {
      toast.error(
        t`Could not save to this browser. Check that site storage is enabled and try again.`,
      );
      return false;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <main className="h-full overflow-y-auto bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-4 pt-7 pb-12 sm:px-8 sm:pt-12">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b pb-6">
          <div>
            <p className="mb-2 text-body-sm text-muted-foreground">
              <Trans>Rakazo / Recruiting</Trans>
            </p>
            <h1 className="text-heading1 font-semibold tracking-tight sm:text-display">
              <Trans>Candidate Board</Trans>
            </h1>
            <p className="mt-2 text-body-sm text-muted-foreground">
              <Trans>Saved in this browser only.</Trans>
            </p>
          </div>
          <Button size="xl" disabled={!board.data} onClick={() => setSelection("new")}>
            <Plus aria-hidden />
            <Trans>New candidate</Trans>
          </Button>
        </header>
        {board.isPending && (
          <p role="status" className="flex items-center gap-2 text-muted-foreground">
            <Spinner />
            <Trans>Loading candidates…</Trans>
          </p>
        )}
        {board.isError && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Notice tone="error">
              <Trans>
                Could not read candidates. Check that site storage is enabled, then retry.
              </Trans>
            </Notice>
            <Button
              variant="outline"
              disabled={board.isFetching}
              onClick={() => void board.refetch()}
            >
              <Trans>Retry</Trans>
            </Button>
          </div>
        )}
        {board.data && (
          <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stages.map((stage, index) => {
              const cards = candidates.filter((candidate) => candidate.stage === stage);
              return (
                <section
                  aria-labelledby={`candidate-stage-${stage}`}
                  className="min-w-0 rounded-xl border bg-muted/40 p-3"
                  key={stage}
                >
                  <header className="mb-3 flex items-center gap-2 px-1 py-1">
                    <span aria-hidden className={`size-2 rounded-full ${dots[index]}`} />
                    <h2 id={`candidate-stage-${stage}`} className="font-semibold">
                      {labels[stage]}
                    </h2>
                    <span className="ml-auto rounded-full border px-2 text-body-sm text-muted-foreground tabular-nums">
                      {cards.length}
                    </span>
                  </header>
                  {cards.length ? (
                    <ul className="space-y-2">
                      {cards.map((candidate) => (
                        <li key={candidate.id}>
                          <button
                            type="button"
                            className="w-full rounded-lg border bg-card p-3 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                            onClick={() => setSelection({ id: candidate.id })}
                          >
                            <span className="flex items-center justify-between gap-2 font-semibold">
                              <span className="min-w-0 [overflow-wrap:anywhere]">
                                {candidate.name}
                              </span>
                              <ChevronRight
                                aria-hidden
                                className="size-4 shrink-0 text-muted-foreground"
                              />
                            </span>
                            <span className="mt-0.5 block text-body-sm text-muted-foreground [overflow-wrap:anywhere]">
                              {candidate.role}
                            </span>
                            <span className="mt-2 line-clamp-2 text-body-sm [overflow-wrap:anywhere]">
                              {candidate.background}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-lg border border-dashed px-3 py-5 text-center text-body-sm text-muted-foreground">
                      {stage === "generated" ? (
                        <Trans>New candidates start here.</Trans>
                      ) : (
                        <Trans>No candidates in this stage.</Trans>
                      )}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
      <Dialog
        open={selection === "new" || Boolean(selected)}
        onOpenChange={(open) => {
          if (!open && !lock.current) setSelection(null);
        }}
      >
        {selection === "new" && (
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                <Trans>New candidate</Trans>
              </DialogTitle>
              <DialogDescription>
                <Trans>All fields are required.</Trans>
              </DialogDescription>
            </DialogHeader>
            <CandidateForm
              saving={saving}
              create={async (profile) => {
                if (await save(() => createCandidate(profile))) setSelection(null);
              }}
            />
          </DialogContent>
        )}
        {selected && (
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
            <DialogHeader className="pr-8 [overflow-wrap:anywhere]">
              <DialogTitle>{selected.name}</DialogTitle>
              <DialogDescription>{selected.role}</DialogDescription>
            </DialogHeader>
            <CandidateDetails
              key={selected.id}
              candidate={selected}
              labels={labels}
              saving={saving}
              save={save}
            />
          </DialogContent>
        )}
      </Dialog>
    </main>
  );
}

function CandidateForm({
  saving,
  create,
}: {
  saving: boolean;
  create: (profile: Profile) => Promise<void>;
}) {
  const { t } = useLingui();
  const prefix = useId();
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const fields = [
    ["name", t`Name`],
    ["role", t`Role`],
    ["background", t`Background`],
    ["strengths", t`Strengths`],
    ["blindSpot", t`Blind spot`],
  ] as const;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = candidateProfile.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    if (!result.success) {
      const paths = result.error.issues.map((issue) => String(issue.path[0]));
      setInvalid(new Set(paths));
      event.currentTarget.querySelector<HTMLElement>(`[name="${paths[0]}"]`)?.focus();
      return;
    }
    setInvalid(new Set());
    void create(result.data);
  }
  return (
    <form className="space-y-4" onSubmit={submit} noValidate>
      {fields.map(([name, label], index) => {
        const Component = index < 2 ? Input : Textarea;
        const id = `${prefix}-${name}`;
        const error = invalid.has(name);
        return (
          <Field key={name} data-invalid={error}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Component
              id={id}
              name={name}
              maxLength={limits[name]}
              required
              disabled={saving}
              aria-invalid={error}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={() => {
                if (error) setInvalid((old) => new Set([...old].filter((key) => key !== name)));
              }}
            />
            {error && (
              <FieldError id={`${id}-error`}>
                <Trans>Enter a value for {label}.</Trans>
              </FieldError>
            )}
          </Field>
        );
      })}
      <Button size="xl" type="submit" disabled={saving}>
        {saving && <Spinner />}
        <Trans>Create candidate</Trans>
      </Button>
    </form>
  );
}

function CandidateDetails({
  candidate,
  labels,
  saving,
  save,
}: {
  candidate: Candidate;
  labels: Record<Candidate["stage"], string>;
  saving: boolean;
  save: (write: () => Promise<Candidate>) => Promise<boolean>;
}) {
  const { t } = useLingui();
  const stageId = useId();
  const noteId = useId();
  const [note, setNote] = useState("");
  const [invalid, setInvalid] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = noteText.safeParse(note);
    setInvalid(!parsed.success);
    if (!parsed.success) {
      event.currentTarget.querySelector("textarea")?.focus();
      return;
    }
    if (await save(() => addInterviewNote(candidate.id, parsed.data))) setNote("");
  }
  return (
    <div className="min-w-0 space-y-5">
      <Field>
        <FieldLabel htmlFor={stageId}>
          <Trans>Stage</Trans>
        </FieldLabel>
        <OptionSelect
          id={stageId}
          size="xl"
          value={candidate.stage}
          disabled={saving}
          options={stages.map((value) => ({ value, label: labels[value] }))}
          onValueChange={(stage) => {
            if (candidate.stage !== stage) void save(() => moveCandidate(candidate.id, stage));
          }}
        />
      </Field>
      <dl className="space-y-3 rounded-lg border p-4 text-body-sm">
        {[
          [t`Background`, candidate.background],
          [t`Strengths`, candidate.strengths],
          [t`Blind spot`, candidate.blindSpot],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="font-semibold">{label}</dt>
            <dd className="mt-1 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <section className="space-y-3 border-t pt-4" aria-labelledby={`${noteId}-heading`}>
        <h3 className="font-semibold" id={`${noteId}-heading`}>
          <Trans>Interview notes</Trans>
        </h3>
        {candidate.notes.length ? (
          <ul className="space-y-2">
            {candidate.notes.map((entry) => (
              <li key={entry.id} className="rounded-lg border p-3 text-body-sm">
                <time
                  dateTime={new Date(entry.createdAt).toISOString()}
                  className="text-muted-foreground"
                >
                  {new Date(entry.createdAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </time>
                <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.body}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body-sm text-muted-foreground">
            <Trans>No interview notes yet.</Trans>
          </p>
        )}
        <form className="space-y-2" onSubmit={submit} noValidate>
          <Field data-invalid={invalid}>
            <FieldLabel htmlFor={noteId}>
              <Trans>New note</Trans>
            </FieldLabel>
            <Textarea
              id={noteId}
              maxLength={noteLimit}
              value={note}
              required
              disabled={saving}
              aria-invalid={invalid}
              aria-describedby={invalid ? `${noteId}-error` : undefined}
              onChange={(event) => {
                setNote(event.target.value);
                setInvalid(false);
              }}
            />
            {invalid && (
              <FieldError id={`${noteId}-error`}>
                <Trans>Enter an interview note.</Trans>
              </FieldError>
            )}
          </Field>
          <Button size="xl" type="submit" disabled={saving}>
            {saving && <Spinner />}
            <Trans>Add note</Trans>
          </Button>
        </form>
      </section>
    </div>
  );
}
