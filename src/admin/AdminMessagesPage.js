import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  deleteAdminMessage,
  listAdminMessages,
  sendAdminMessageReply,
  setMessageArchived,
} from "../services/portfolioAdminService";
import { useLanguage } from "../i18n/LanguageContext";

function formatReceivedAt(value, language) {
  return new Intl.DateTimeFormat(language === "fr" ? "fr-FR" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Dakar",
  }).format(new Date(value));
}

function hasSentReply(message) {
  return message.replies.some((reply) => reply.delivery_status === "sent");
}

export default function AdminMessagesPage() {
  const { language, t } = useLanguage();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const rows = await listAdminMessages();
      setMessages(rows);
      setSelectedId((current) => rows.some((message) => message.id === current) ? current : null);
    } catch (loadError) {
      setError("Impossible de charger la boîte de réception.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (!supabase) return undefined;
    const channel = supabase
      .channel("admin-message-inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "portfolio_messages" }, () => load(false))
      .on("postgres_changes", { event: "*", schema: "public", table: "portfolio_message_replies" }, () => load(false))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  const visibleMessages = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return messages.filter((message) => {
      const replied = hasSentReply(message);
      const matchesFilter = filter === "all" ||
        (filter === "unanswered" && !replied) ||
        (filter === "answered" && replied) ||
        (filter === "archived" && message.is_archived);
      const matchesSearch = !term || [
        message.sender_name,
        message.sender_email,
        message.subject,
        message.body,
      ].some((value) => String(value || "").toLocaleLowerCase().includes(term));
      return matchesFilter && matchesSearch;
    });
  }, [filter, messages, search]);

  const selected = messages.find((message) => message.id === selectedId);
  const unansweredCount = messages.filter((message) => !hasSentReply(message) && !message.is_archived).length;

  const handleReply = async (event) => {
    event.preventDefault();
    if (!selected || !replyBody.trim()) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const result = await sendAdminMessageReply(selected.id, replyBody.trim());
      setReplyBody("");
      setNotice(result?.warning
        ? "L’e-mail a été envoyé, mais son statut n’a pas pu être actualisé. Vérifie l’historique avant de réessayer."
        : "Réponse envoyée par e-mail et enregistrée dans l’historique.");
      await load(false);
    } catch (replyError) {
      await load(false);
      setError(replyError instanceof Error && replyError.message
        ? replyError.message
        : "L’envoi réel de la réponse a échoué. Vérifie la configuration de l’Edge Function et de Resend.");
    } finally {
      setSending(false);
    }
  };

  const handleArchive = async (message) => {
    setError("");
    setNotice("");
    try {
      await setMessageArchived(message.id, !message.is_archived);
      setNotice(message.is_archived ? "Message désarchivé." : "Message archivé.");
      await load(false);
    } catch {
      setError("Impossible de modifier l’archivage du message.");
    }
  };

  const handleDelete = async (message) => {
    if (!window.confirm(t("Supprimer définitivement le message de {{name}} ainsi que son historique de réponses ?", { name: message.sender_name }))) return;
    setError("");
    setNotice("");
    try {
      await deleteAdminMessage(message.id);
      setSelectedId(null);
      setNotice("Message et historique supprimés.");
      await load(false);
    } catch {
      setError("Impossible de supprimer le message.");
    }
  };

  return (
    <section className="admin-module" aria-labelledby="admin-messages-title">
      <div className="admin-module-heading">
        <div>
          <span className="admin-eyebrow">{t("Boîte de réception")}</span>
          <h2 id="admin-messages-title">{t("Messages")}</h2>
          <p>{t(unansweredCount === 1 ? "message sans réponse envoyée." : "messages sans réponse envoyée.")}</p>
        </div>
      </div>
      {notice && <p className="admin-notice" role="status">{t(notice)}</p>}
      {error && <p className="admin-alert" role="alert">{t(error)}</p>}

      <div className="admin-message-layout">
        <section className="admin-message-list" aria-label={t("Liste des messages")}>
          <label className="admin-search">
            <span>{t("Recherche")}</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Nom, e-mail, sujet ou contenu…")} />
          </label>
          <label className="admin-search">
            <span>{t("Filtrer")}</span>
            <select value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">{t("Tous les messages")}</option>
              <option value="unanswered">{t("Sans réponse envoyée")}</option>
              <option value="answered">{t("Avec réponse envoyée")}</option>
              <option value="archived">{t("Archivés")}</option>
            </select>
          </label>
          {loading ? <p className="admin-empty-copy" role="status">{t("Chargement des messages…")}</p> : (
            visibleMessages.length ? visibleMessages.map((message) => {
              const replied = hasSentReply(message);
              return (
                <button
                  type="button"
                  className={`admin-message-item${selectedId === message.id ? " is-selected" : ""}`}
                  key={message.id}
                  onClick={() => { setSelectedId(message.id); setError(""); setNotice(""); }}
                >
                  <span className="admin-message-item-top">
                    <strong>{message.sender_name}</strong>
                    <small>{formatReceivedAt(message.received_at, language)}</small>
                  </span>
                  <strong className="admin-message-subject">{message.subject}</strong>
                  <span className={`admin-status-pill${replied ? " is-published" : ""}`}>
                    {message.is_archived ? t("Archivé") : replied ? t("Répondu") : t("Sans réponse")}
                  </span>
                </button>
              );
            }) : <p className="admin-empty-copy">{error ? t("Les messages ne sont pas disponibles.") : t("Aucun message ne correspond à ces filtres.")}</p>
          )}
        </section>

        <section className="admin-message-detail" aria-label={t("Détail du message")}>
          {!selected ? (
            <div className="admin-empty-state">
              <h3>{t("Sélectionne un message")}</h3>
              <p>{t("Le contenu original est en lecture seule. Les réponses et leur statut d’envoi apparaîtront ici.")}</p>
            </div>
          ) : (
            <>
              <div className="admin-message-detail-heading">
                <div>
                  <span className="admin-eyebrow">{t("Reçu le {{date}}", { date: formatReceivedAt(selected.received_at, language) })}</span>
                  <h3>{selected.subject}</h3>
                  <p>{selected.sender_name} · <a href={`mailto:${selected.sender_email}`}>{selected.sender_email}</a></p>
                </div>
                <div className="admin-record-actions">
                  <button className="admin-button admin-button--secondary" type="button" onClick={() => handleArchive(selected)}>
                    {selected.is_archived ? t("Désarchiver") : t("Archiver")}
                  </button>
                  <button className="admin-button admin-button--danger" type="button" onClick={() => handleDelete(selected)}>{t("Supprimer")}</button>
                </div>
              </div>
              <article className="admin-message-original">
                <h4>{t("Message original · lecture seule")}</h4>
                <p>{selected.body}</p>
              </article>
              <div className="admin-reply-history">
                <h4>{t("Historique des réponses")}</h4>
                {selected.replies.length ? selected.replies.map((reply) => (
                  <article className="admin-reply-item" key={reply.id}>
                    <span className={`admin-status-pill${reply.delivery_status === "sent" ? " is-published" : ""}`}>
                      {reply.delivery_status === "sent" ? t("Envoyé") : reply.delivery_status === "failed" ? t("Échec d’envoi") : t("En attente")}
                    </span>
                    <small>{formatReceivedAt(reply.sent_at || reply.created_at, language)}</small>
                    <p>{reply.body}</p>
                  </article>
                )) : <p className="admin-empty-copy">{t("Aucune réponse enregistrée.")}</p>}
              </div>
              <form className="admin-reply-form" onSubmit={handleReply}>
                <label htmlFor="admin-message-reply">{t("Répondre par e-mail")}</label>
                <textarea id="admin-message-reply" rows="5" value={replyBody} onChange={(event) => setReplyBody(event.target.value)} required maxLength={10000} />
                <button className="admin-button" type="submit" disabled={sending || !replyBody.trim()}>
                  {sending ? t("Envoi en cours…") : t("Envoyer la réponse")}
                </button>
                <small>{t("L’envoi nécessite l’Edge Function déployée et Resend configuré côté Supabase.")}</small>
              </form>
            </>
          )}
        </section>
      </div>
    </section>
  );
}
