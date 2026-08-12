"use client";

import { useState } from "react";
import SingleFileView from "@/components/SingleFileView";
import RepositoryView from "@/components/RepositoryView";
import GitHubView from "@/components/GitHubView";

type AppMode = "single" | "repository" | "github";

export default function Home() {
  const [mode, setMode] = useState<AppMode>("single");

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-white">
      {/* HEADER */}
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white font-bold text-black">
              C
            </div>

            <div>
              <h1 className="text-lg font-semibold">CodeLens AI</h1>
              <p className="text-xs text-gray-500">
                Intelligent Code Analysis
              </p>
            </div>
          </div>

          {/* MODE NAVIGATION */}
          <nav className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
            <NavButton
              active={mode === "single"}
              onClick={() => setMode("single")}
            >
              Single File
            </NavButton>
            <NavButton
              active={mode === "repository"}
              onClick={() => setMode("repository")}
            >
              Repository
            </NavButton>
            <NavButton
              active={mode === "github"}
              onClick={() => setMode("github")}
            >
              GitHub
            </NavButton>
          </nav>

          <div className="flex items-center gap-3">
            <span className="rounded-full border border-green-500/20 bg-green-500/10 px-3 py-1 text-xs text-green-400">
              System Online
            </span>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <section className="mx-auto max-w-7xl px-6 py-8">
        {/* Title area */}
        <div className="mb-8">
          <p className="mb-2 text-sm font-medium text-blue-400">
            AI-POWERED DEVELOPER TOOL
          </p>

          <h2 className="max-w-3xl text-3xl font-bold tracking-tight">
            {mode === "single" && (
              <>
                Analyze your code.
                <span className="text-gray-500"> Visually.</span>
              </>
            )}
            {mode === "repository" && (
              <>
                Explore your repository.
                <span className="text-gray-500"> Deeply.</span>
              </>
            )}
            {mode === "github" && (
              <>
                Analyze GitHub repos.
                <span className="text-gray-500"> Instantly.</span>
              </>
            )}
          </h2>

          <p className="mt-3 max-w-2xl text-sm text-gray-400">
            {mode === "single" &&
              "Paste Python code, analyze its structure, explore the AST, detect complexity and code smells, and get AI-powered insights."}
            {mode === "repository" &&
              "Upload a ZIP repository to analyze all Python files, explore dependencies, assess risk, and detect code quality issues."}
            {mode === "github" &&
              "Enter a public GitHub repository URL to download and analyze its Python codebase automatically."}
          </p>
        </div>

        {/* VIEW CONTENT */}
        {mode === "single" && <SingleFileView />}
        {mode === "repository" && <RepositoryView />}
        {mode === "github" && <GitHubView />}
      </section>
    </main>
  );
}

function NavButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
        active
          ? "bg-white/10 text-white"
          : "text-gray-500 hover:text-gray-300"
      }`}
    >
      {children}
    </button>
  );
}