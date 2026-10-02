import type { StoredHabit } from "./challenge";

/** Habits a new account starts with (shown in the Home until the user changes the list). */
export const DEFAULT_HABITS: StoredHabit[] = [
  { id: "h1", name: "Treinar", emoji: "💪" },
  { id: "h2", name: "Estudar", emoji: "📚" },
  { id: "h3", name: "Beber água", emoji: "💧" },
  { id: "h4", name: "Ler", emoji: "📖" },
  { id: "h5", name: "Arrumar o quarto", emoji: "🧹" },
];
