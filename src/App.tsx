// Top-level app shell, routes and the bottom tab bar.
//
// HashRouter keeps the page path after a "#" (e.g. /#/recipes/abc). That works on any
// static host with no server setup, which matters when we put this online.
import { HashRouter, NavLink, Route, Routes } from "react-router";
import { BakeDayPage } from "./features/bakeday/BakeDayPage";
import { PlannerPage } from "./features/bakeday/PlannerPage";
import { ShoppingPage } from "./features/bakeday/ShoppingPage";
import { RecipeEditPage } from "./features/recipes/RecipeEditPage";
import { RecipeListPage } from "./features/recipes/RecipeListPage";
import { RecipeViewPage } from "./features/recipes/RecipeViewPage";
import { ImportPage } from "./features/sync/ImportPage";
import { SyncPage } from "./features/sync/SyncPage";

const TABS = [
  { to: "/", emoji: "📖", label: "Recipes" },
  { to: "/bake-day", emoji: "🧺", label: "Bake day" },
  { to: "/shopping", emoji: "🛒", label: "Shopping" },
  { to: "/plan", emoji: "⏰", label: "Plan" },
  { to: "/sync", emoji: "📱", label: "Sync" },
];

export default function App() {
  return (
    <HashRouter>
      <main>
        <Routes>
          <Route path="/" element={<RecipeListPage />} />
          <Route path="/recipes/new" element={<RecipeEditPage />} />
          <Route path="/recipes/:id" element={<RecipeViewPage />} />
          <Route path="/recipes/:id/edit" element={<RecipeEditPage />} />
          <Route path="/bake-day" element={<BakeDayPage />} />
          <Route path="/shopping" element={<ShoppingPage />} />
          <Route path="/plan" element={<PlannerPage />} />
          <Route path="/sync" element={<SyncPage />} />
          <Route path="/import/:data" element={<ImportPage />} />
        </Routes>
      </main>
      <nav className="tab-bar">
        {TABS.map((t) => (
          // `end` on "/" stops it lighting up for every page
          <NavLink key={t.to} to={t.to} end={t.to === "/"}>
            <span className="tab-emoji">{t.emoji}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </HashRouter>
  );
}
