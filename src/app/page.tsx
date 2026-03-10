"use client";

import React, { useState, useRef } from "react";
import { db } from "@/lib/db";
import { id } from "@instantdb/react";
import type { AppSchema } from "@/instant.schema";
import type { InstaQLEntity } from "@instantdb/react";

type PoemWithAuthor = InstaQLEntity<
  AppSchema,
  "poems",
  { author: {} }
>;

const poemsQuery = {
  poems: {
    $: { order: { createdAt: "desc" as const } },
    author: {},
  },
};

function PoemList({
  poems,
  isLoading,
  error,
}: {
  poems: PoemWithAuthor[];
  isLoading: boolean;
  error: Error | { message: string } | null | undefined;
}) {
  if (isLoading) {
    return <p className="text-gray-500">Loading poems...</p>;
  }
  if (error) {
    return <p className="text-red-500">Error: {error.message}</p>;
  }
  if (poems.length === 0) {
    return (
      <p className="text-gray-500">No poems yet. Log in and be the first to share one.</p>
    );
  }
  return (
    <ul className="space-y-6">
      {poems.map((poem) => (
        <li
          key={poem.id}
          className="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
        >
          <h3 className="font-medium text-lg">{poem.title}</h3>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-gray-700 dark:text-gray-300">
            {poem.body}
          </pre>
          <p className="mt-2 text-xs text-gray-500">
            by {(poem as { author?: { email?: string } }).author?.email ?? "Anonymous"}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Main({
  poems,
  isLoading,
  error,
}: {
  poems: PoemWithAuthor[];
  isLoading: boolean;
  error: Error | { message: string } | null | undefined;
}) {
  const user = db.useUser();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex justify-between items-center">
        <h1 className="text-xl font-semibold tracking-tight">Poetry</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">
            {user?.email ?? "Signed in"}
          </span>
          <button
            type="button"
            onClick={() => db.auth.signOut()}
            className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white underline"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6 space-y-8">
        <section>
          <h2 className="text-lg font-medium mb-3">Post a poem</h2>
          <PoemForm />
        </section>

        <section>
          <h2 className="text-lg font-medium mb-3">All poems</h2>
          <PoemList poems={poems} isLoading={isLoading} error={error} />
        </section>
      </main>
    </div>
  );
}

function PoemForm() {
  const user = db.useUser();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !title.trim() || !body.trim()) return;
    const poemId = id();
    db.transact(
      db.tx.poems[poemId]
        .update({
          title: title.trim(),
          body: body.trim(),
          createdAt: Date.now(),
        })
        .link({ author: user.id })
    );
    setTitle("");
    setBody("");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title"
        className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-transparent"
        required
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Your poem..."
        rows={6}
        className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-transparent resize-y"
        required
      />
      <button
        type="submit"
        className="px-4 py-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded font-medium hover:opacity-90"
      >
        Share poem
      </button>
    </form>
  );
}

function GuestView({
  poems,
  isLoading,
  error,
}: {
  poems: PoemWithAuthor[];
  isLoading: boolean;
  error: Error | { message: string } | null | undefined;
}) {
  const [sentEmail, setSentEmail] = useState("");

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-200 dark:border-gray-700 px-4 py-3">
        <h1 className="text-xl font-semibold tracking-tight">Poetry</h1>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6 space-y-8">
        <section className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <h2 className="text-lg font-medium mb-3">Log in to post a poem</h2>
          {!sentEmail ? (
            <EmailStep onSendEmail={setSentEmail} />
          ) : (
            <CodeStep sentEmail={sentEmail} />
          )}
        </section>

        <section>
          <h2 className="text-lg font-medium mb-3">All poems</h2>
          <PoemList poems={poems} isLoading={isLoading} error={error} />
        </section>
      </main>
    </div>
  );
}

function EmailStep({ onSendEmail }: { onSendEmail: (email: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const inputEl = inputRef.current;
    if (!inputEl) return;
    const email = inputEl.value;
    onSendEmail(email);
    db.auth.sendMagicCode({ email }).catch((err) => {
      alert("Failed to send code: " + (err?.body?.message ?? err?.message));
      onSendEmail("");
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col space-y-4">
      <p className="text-gray-600 dark:text-gray-400 text-sm">
        Enter your email and we&apos;ll send you a verification code. We&apos;ll create an
        account for you if you don&apos;t already have one.
      </p>
      <input
        ref={inputRef}
        type="email"
        className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-transparent"
        placeholder="Enter your email"
        required
        autoFocus
      />
      <button
        type="submit"
        className="w-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 py-2 rounded font-medium hover:opacity-90"
      >
        Send code
      </button>
    </form>
  );
}

function CodeStep({ sentEmail }: { sentEmail: string }) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const inputEl = inputRef.current;
    if (!inputEl) return;
    const code = inputEl.value;
    db.auth.signInWithMagicCode({ email: sentEmail, code }).catch((err) => {
      inputEl.value = "";
      alert("Invalid or expired code: " + (err?.body?.message ?? err?.message));
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col space-y-4">
      <p className="text-gray-600 dark:text-gray-400 text-sm">
        We sent an email to <strong>{sentEmail}</strong>. Check your inbox and
        enter the code.
      </p>
      <input
        ref={inputRef}
        type="text"
        className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-transparent"
        placeholder="123456..."
        required
        autoFocus
      />
      <button
        type="submit"
        className="w-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 py-2 rounded font-medium hover:opacity-90"
      >
        Verify code
      </button>
    </form>
  );
}

export default function App() {
  const { isLoading, error, data } = db.useQuery(poemsQuery);
  const poems = (data?.poems ?? []) as PoemWithAuthor[];

  return (
    <>
      <db.SignedIn>
        <Main poems={poems} isLoading={isLoading} error={error} />
      </db.SignedIn>
      <db.SignedOut>
        <GuestView poems={poems} isLoading={isLoading} error={error} />
      </db.SignedOut>
    </>
  );
}
