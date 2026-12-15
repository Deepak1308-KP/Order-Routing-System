import { Layers } from "lucide-react";
import "./PlaceholderPage.css";

export default function PlaceholderPage({ title, description }) {
  return (
    <div className="placeholder-card">
      <div className="placeholder-icon">
        <Layers size={28} />
      </div>
      <h2 className="placeholder-title">{title}</h2>
      <p className="placeholder-desc">{description}</p>
      <span className="placeholder-tag">Ready for next implementation phase</span>
    </div>
  );
}
