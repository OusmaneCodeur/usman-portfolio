import { useState } from "react";
import Button from "./Button";
import { FiSend } from "react-icons/fi";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../i18n/LanguageContext";

const FORM_ID = (process.env.REACT_APP_FORMSPREE_ID || "").trim();
const empty = { name: "", email: "", subject: "", message: "" };
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function ContactForm() {
  const { t } = useLanguage();
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [feedback, setFeedback] = useState("");
  const [feedbackValues, setFeedbackValues] = useState({});

  const change = (e) => setValues({ ...values, [e.target.name]: e.target.value });

  const validate = () => {
    const err = {};
    if (!values.name.trim()) err.name = "Veuillez saisir votre nom.";
    if (!values.email.trim()) err.email = "Veuillez saisir votre email.";
    else if (!emailOk(values.email)) err.email = "Format d'email invalide.";
    if (!values.subject.trim()) err.subject = "Veuillez saisir un sujet.";
    if (!values.message.trim()) err.message = "Veuillez écrire votre message.";
    return err;
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = validate();
    setErrors(err);
    if (Object.keys(err).length) return;
    const submittedName = values.name.trim();
    if (!FORM_ID && !supabase) {
      setStatus("error");
      setFeedback("Le formulaire de contact n'est pas configuré. Écrivez-moi directement par email.");
      return;
    }
    setStatus("loading");

    const databaseRequest = supabase
      ? supabase.from("portfolio_messages").insert({
          sender_name: values.name.trim(),
          sender_email: values.email.trim(),
          subject: values.subject.trim(),
          body: values.message.trim(),
        })
      : Promise.resolve({ error: new Error("Supabase n'est pas configuré.") });
    const formspreeRequest = FORM_ID
      ? fetch(`https://formspree.io/f/${FORM_ID}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(values),
        }).then((response) => {
          if (!response.ok) throw new Error("Formspree n'a pas accepté le message.");
          return response;
        })
      : Promise.resolve(null);

    const [databaseResult, formspreeResult] = await Promise.allSettled([databaseRequest, formspreeRequest]);
    const savedInSupabase = databaseResult.status === "fulfilled" && !databaseResult.value.error;
    const sentByFormspree = formspreeResult.status === "fulfilled" && Boolean(formspreeResult.value);

    if (savedInSupabase && sentByFormspree) {
      setStatus("success");
      setFeedback("Merci {{name}} pour votre message ! Votre demande a bien été reçue. Nous vous répondrons dans les plus brefs délais.");
      setFeedbackValues({ name: submittedName });
      setValues(empty);
    } else if (savedInSupabase) {
      setStatus("success");
      setFeedback("Merci {{name}} pour votre message ! Votre demande a bien été reçue. Nous vous répondrons dans les plus brefs délais. La notification Formspree n'a pas pu être confirmée.");
      setFeedbackValues({ name: submittedName });
      setValues(empty);
    } else if (sentByFormspree) {
      setStatus("error");
      setFeedback("Votre message a été transmis par e-mail, mais n'a pas pu être enregistré dans la boîte Admin. Évite de le renvoyer ; contacte directement l'administrateur à propos de ce problème.");
      setValues(empty);
    } else {
      setStatus("error");
      setFeedback("Le message n'a été ni enregistré ni envoyé. Vérifie la configuration puis réessaie.");
    }
  };

  const field = (name, label, props = {}) => (
    <div className="field">
      <label htmlFor={name}>{t(label)}</label>
      {props.textarea ? (
        <textarea id={name} name={name} rows="5" value={values[name]} onChange={change} aria-invalid={!!errors[name]} />
      ) : (
        <input id={name} name={name} type={props.type || "text"} value={values[name]} onChange={change} aria-invalid={!!errors[name]} />
      )}
      {errors[name] && <span className="field__error" role="alert">{t(errors[name])}</span>}
    </div>
  );

  return (
    <form className="contact-form" onSubmit={submit} noValidate>
      {field("name", "Nom complet")}
      {field("email", "Adresse email", { type: "email" })}
      {field("subject", "Sujet")}
      {field("message", "Message", { textarea: true })}
      <Button type="submit" data-analytics-key="contact:submit" disabled={status === "loading"} icon={<FiSend />}>
        {status === "loading" ? t("Envoi en cours…") : t("Envoyer mon message")}
      </Button>
      {(status === "success" || status === "error") && (
        <p className={`form-msg form-msg--${status}`} role="status">{t(feedback, feedbackValues)}</p>
      )}
    </form>
  );
}
