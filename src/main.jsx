import { initializeBoot } from './boot/experienceBoot.js';
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";


import App from "./App";
import "./index.css";

initializeBoot();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);