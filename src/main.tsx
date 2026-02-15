
  import { createRoot } from "react-dom/client";
  import { HelmetProvider } from "react-helmet-async";
  import { LanguageProvider } from "./contexts/LanguageContext";
  import App from "./app/App.tsx";
  import "./styles/index.css";

  createRoot(document.getElementById("root")!).render(
    <HelmetProvider>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </HelmetProvider>
  );
