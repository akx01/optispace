import ErrorBoundary from "./components/ErrorBoundary";
import AppLayout from "./layouts/AppLayout";

export default function App() {
  return (
    <ErrorBoundary>
      <AppLayout />
    </ErrorBoundary>
  );
}
