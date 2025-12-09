import { Home } from "./Home";
import { Menu } from "./Menu";

function App() {
  return (
    <div className="grid grid-rows-[auto_1fr_4px] grid-cols-[75px_auto_4px] min-h-screen bg-linear-to-b from-[rgba(97,31,105,1)] to-[rgba(128,38,113,1)]">
      <aside className="row-span-3 pt-8 px-1">
        <Menu />
      </aside>
      <header className="h-8"></header>
      <div className="row-span-3"></div>
      <main className="flex-1 bg-white rounded-lg shadow-2xl">
        <Home />
      </main>
      <footer></footer>
    </div>
  );
}

export default App;
