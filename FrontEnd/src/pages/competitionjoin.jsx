import { Navigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import PageState from "../components/PageState.jsx";
import { joinByCode } from "../lib/api.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import "./competitionpage.css";

/* /kompetisi/gabung/:code -> ikut kompetisi lewat kode undangan, lalu masuk ke ruangnya. */
export default function CompetitionJoinPage() {
  useTitle("Gabung Kompetisi");
  const { code } = useParams();
  const { data, error, reload } = useApi(() => joinByCode(code), [code]);
  if (data?.slug) return <Navigate to={"/kompetisi/" + data.slug} replace />;
  return (
    <div className="comp-page">
      <Navbar active="kompetisi" />
      <PageState error={error} onRetry={reload} backTo="/kompetisi" backLabel="Kembali ke Arena" />
    </div>
  );
}
