import { Desk } from './ui/Desk';

/**
 * App root. The store auto-initialises from DEFAULT_SCENARIO (see store.ts), so
 * there is nothing to bootstrap here — we simply mount the Desk.
 */
export default function App() {
  return <Desk />;
}
