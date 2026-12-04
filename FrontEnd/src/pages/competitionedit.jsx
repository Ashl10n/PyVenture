import { useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import PageState from "../components/PageState.jsx";
import { getCompetitionEdit } from "../lib/api.js";
import { useApi } from "../lib/useApi.js";
import { useTitle } from "../lib/useTitle.js";
import { CompetitionForm } from "./competitioncreate.jsx";
import "./competitionpage.css";

/* /kompetisi/:slug/edit — hanya admin pembuat (server menolak yang lain dengan 403). */
export default function CompetitionEditPage() {
  const { slug } = useParams();
  useTitle("Edit Kompetisi");
  const { data, error, reload } = useApi(() => getCompetitionEdit(slug), [slug]);

  if (data && (data.state === "upcoming" || data.state === "running")) {
    return <CompetitionForm key={data.slug} initial={data} />;
  }
  const locked = data && {
    status: 409,
    message:
      data.state === "cancelled"
        ? "Kompetisi ini sudah dibatalkan, jadi tidak bisa diubah lagi."
        : "Kompetisi sudah selesai. Hasil & hadiah yang sudah dibagikan tidak bisa diubah.",
  };
  return (
    <div className="comp-page">
      <Navbar active="kompetisi" />
      <PageState error={locked || error} onRetry={locked ? undefined : reload} backTo={"/kompetisi/" + slug} backLabel="Ke Ruang Kompetisi" />
    </div>
  );
}
