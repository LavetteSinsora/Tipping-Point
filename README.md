# TIPPING POINT

*A real-time game about governing a world through escalating climate crisis, one dispatch at a time.*

You sit at the desk of a government already sliding into climate crisis. Reports pile up — droughts, strikes, breakthroughs, backlashes. You read them, then decide whether to act with a hand of **policy cards**. The catch: every policy that calms one part of the world quietly pushes pressure into another, so the fix you made earlier becomes the crisis arriving now. *Papers, Please* meets *Frostpunk*, about climate policy and its second- and third-order effects.

---

## ▶️ How to play it in your browser (no coding experience needed)

The game runs locally on your own computer in a web browser. It takes about 5 minutes to set up the first time. Just follow these steps in order.

### Step 1 — Install Node.js (one time only)

Node.js is the free tool that runs the game on your machine.

1. Go to **https://nodejs.org**
2. Download the **"LTS"** version (the big green button) and run the installer, accepting the defaults.
3. That's it — this also installs a tool called `npm` that the next steps use.

> You only ever have to do this once. If you already have Node.js, skip to Step 2.

### Step 2 — Get the project onto your computer

**Option A — you received a ZIP file or folder:** unzip it somewhere easy to find (e.g. your Desktop). You now have a folder containing this README. Skip to Step 3.

**Option B — from GitHub:** open **https://github.com/LavetteSinsora/Tipping-Point**, click the green **“Code”** button, choose **“Download ZIP”**, and unzip it. (Advanced users can instead run `git clone https://github.com/LavetteSinsora/Tipping-Point.git`.)

### Step 3 — Open a Terminal **inside** the project folder

You need a command window pointed at the project folder (the one with this README in it).

- **Mac:** open the **Terminal** app, type `cd ` (with a space), then **drag the project folder** onto the Terminal window and press **Enter**.
- **Windows:** open the project folder in File Explorer, click the address bar, type `cmd`, and press **Enter**.

### Step 4 — Install and start the game

In that Terminal window, type these two commands, pressing **Enter** after each. The first one downloads what the game needs (takes a minute); the second starts it.

```bash
npm install
npm run dev
```

After `npm run dev`, you'll see something like:

```
  ➜  Local:   http://localhost:5173/
```

### Step 5 — Open the game

Open your web browser (Chrome, Edge, Safari…) and go to:

### **http://localhost:5173/**

The game loads, and a short **how-to-play** overlay appears the first time. You're in. 🎉

### Stopping and restarting

- **To stop the game server:** click the Terminal window and press **Ctrl + C**.
- **To play again later:** repeat **Step 3** and run just `npm run dev` (you don't need `npm install` again).

---

## 🎮 How to play (the 60-second version)

- **Gauges (top):** Heat, Economy, Stability, Capital — shown as dials, no numbers. **Heat is your doom clock; it always rises.** You lose if Heat maxes out or if Economy or Stability bottom out.
- **Dispatches (the stack in the middle):** incoming news reports. **Tap the stack to read one** — opening it **pauses time**. Reports only *inform* you; there's no “act” button. Use **“✓ Read · next”** to work through them.
- **Your hand & slots (bottom):** to actually govern, **tap a policy card, then tap an empty slot.** Every policy eases one sector but pushes pressure onto another — and costs **Capital**, which slowly refills.
- **Cause & effect:** that displaced pressure surfaces *later* as a new crisis, **tagged with the policy that caused it** (“⟵ caused by …”). Tap **[trace]** inside a report to see the chain.
- **Time controls (bottom):** ⏸ pause · ▶ normal · ▶▶ fast. **Spacebar** also pauses/resumes. **⏭** skips ahead to show how the run ends if you do nothing more.
- **Goal:** survive as long as you can. The rare true win is to **stabilize the climate** (cool Heat and hold it).
- **“?” button (top-right):** replays the how-to-play overlay anytime.

Each new run deals a **different hand of policies** and a **different opening situation**, so no two games play the same.

---

## 🛠️ For developers (optional)

Built with **Vite + React + TypeScript + Zustand**. The game logic is a deterministic, seeded engine (`src/engine/`), the content is data (`src/content/`), and the UI is “The Desk” (`src/ui/`).

```bash
npm install      # install dependencies
npm run dev      # start the dev server (http://localhost:5173)
npm run build    # type-check + production build into dist/
npm run preview  # preview the production build
npm test         # run the engine test suite (Vitest)
```

---

## ❓ Troubleshooting

- **`npm` or `node` “command not found”** → Node.js isn't installed or the Terminal was open before installing it. Do Step 1, then close and reopen the Terminal.
- **“Port 5173 is in use”** → the game is already running in another Terminal, or close that one (Ctrl + C) and try again. Vite may also just pick the next free port — use whichever `Local:` URL it prints.
- **The page is blank** → make sure `npm run dev` is still running in the Terminal, and that you used the exact `http://localhost:5173/` address it printed.
- **You want the how-to overlay again** → click the **“?”** button in the top-right of the desk.
