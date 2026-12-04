// Top-level app shell and routes. Shopping list and planner screens get added here later.
//
// HashRouter keeps the page path after a "#" (e.g. /#/recipes/abc). That works on any
// static host with no server setup, which matters when we put this online.
import { HashRouter, Route, Routes } from "react-router";
import { RecipeEditPage } from "./features/recipes/RecipeEditPage";
import { RecipeListPage } from "./features/recipes/RecipeListPage";
import { RecipeViewPage } from "./features/recipes/RecipeViewPage";

export default function App() {
  return (
    <HashRouter>
      <main>
        <Routes>
          <Route path="/" element={<RecipeListPage />} />
          <Route path="/recipes/new" element={<RecipeEditPage />} />
          <Route path="/recipes/:id" element={<RecipeViewPage />} />
          <Route path="/recipes/:id/edit" element={<RecipeEditPage />} />
        </Routes>
      </main>
    </HashRouter>
  );
}
