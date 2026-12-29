import { useT } from "../i18n/Language";
export function EmptyState({ working }: { working: boolean }) {
  const t = useT();
  return (
    <div className="empty">
      <h2 className="display">{working ? t("Drawing your screen…") : t("A blank screen")}</h2>
      {working ? (
        <div className="bones" aria-hidden="true">
          <i style={{ width: "55%" }} />
          <i style={{ width: "100%", height: 90, animationDelay: "0.15s" }} />
          <i style={{ width: "80%", animationDelay: "0.3s" }} />
          <i style={{ width: "40%", animationDelay: "0.45s" }} />
        </div>
      ) : (
        <p>{t("Say or type what you want below. It appears here as it is designed.")}</p>
      )}
    </div>
  );
}
