export type AppLanguage = "English" | "Hindi" | "Spanish" | "French" | "German";

export const LANGUAGE_CODES: Record<AppLanguage, string> = {
  English: "en",
  Hindi: "hi",
  Spanish: "es",
  French: "fr",
  German: "de",
};

interface Translations {
  mainMenu: string;
  dashboard: string;
  overview: string;
  feedbackHub: string;
  knowledgeAssistant: string;
  historyReports: string;
  settings: string;
  searchPlaceholder: string;
  workspaceTitle: string;
  workspaceSubtitle: string;
  profileSettingsTitle: string;
  profileSettingsSubtitle: string;
  saveChanges: string;
  cancel: string;
  changesSaved: string;
  historyTitle: string;
  historySubtitle: string;
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  English: {
    mainMenu: "Main Menu",
    dashboard: "Dashboard",
    overview: "Overview",
    feedbackHub: "Feedback Hub",
    knowledgeAssistant: "Knowledge Assistant",
    historyReports: "History & Reports",
    settings: "Settings",
    searchPlaceholder: "Search modules, actions...",
    workspaceTitle: "Product Intelligence Workspace",
    workspaceSubtitle:
      "Upload customer feedback and move through analytics, AI planning, and final reporting in one flow.",
    profileSettingsTitle: "Profile & Settings",
    profileSettingsSubtitle:
      "Manage your profile details, AI workspace preferences, and system configuration.",
    saveChanges: "Save Changes",
    cancel: "Cancel",
    changesSaved: "Changes saved",
    historyTitle: "History & Reports",
    historySubtitle:
      "Review past feedback analyses, exported product requirement reports, and Jira sync history.",
  },
  Hindi: {
    mainMenu: "मुख्य मेनू",
    dashboard: "डैशबोर्ड",
    overview: "ओवरव्यू",
    feedbackHub: "फ़ीडबैक हब",
    knowledgeAssistant: "नॉलेज असिस्टेंट",
    historyReports: "इतिहास और रिपोर्ट",
    settings: "सेटिंग्स",
    searchPlaceholder: "मॉड्यूल, एक्शन खोजें...",
    workspaceTitle: "प्रोडक्ट इंटेलिजेंस वर्कस्पेस",
    workspaceSubtitle:
      "ग्राहक फ़ीडबैक अपलोड करें और एक ही फ़्लो में एनालिटिक्स, AI प्लानिंग और फ़ाइनल रिपोर्ट देखें।",
    profileSettingsTitle: "प्रोफ़ाइल और सेटिंग्स",
    profileSettingsSubtitle:
      "अपनी प्रोफ़ाइल, AI वर्कस्पेस प्राथमिकताएं और सिस्टम कॉन्फ़िगरेशन प्रबंधित करें।",
    saveChanges: "बदलाव सहेजें",
    cancel: "रद्द करें",
    changesSaved: "बदलाव सहेजे गए",
    historyTitle: "इतिहास और रिपोर्ट",
    historySubtitle:
      "पिछले फ़ीडबैक विश्लेषण, एक्सपोर्ट की गई रिपोर्ट और Jira सिंक इतिहास देखें।",
  },
  Spanish: {
    mainMenu: "Menú Principal",
    dashboard: "Panel",
    overview: "Resumen",
    feedbackHub: "Centro de Feedback",
    knowledgeAssistant: "Asistente de Producto",
    historyReports: "Historial e Informes",
    settings: "Configuración",
    searchPlaceholder: "Buscar módulos, acciones...",
    workspaceTitle: "Espacio de Inteligencia de Producto",
    workspaceSubtitle:
      "Sube comentarios de clientes y avanza por analítica, planificación con IA e informe final en un flujo.",
    profileSettingsTitle: "Perfil y Configuración",
    profileSettingsSubtitle:
      "Administra tu perfil, preferencias de IA y configuración del sistema.",
    saveChanges: "Guardar Cambios",
    cancel: "Cancelar",
    changesSaved: "Cambios guardados",
    historyTitle: "Historial e Informes",
    historySubtitle:
      "Revisa análisis anteriores, informes exportados e historial de sincronización con Jira.",
  },
  French: {
    mainMenu: "Menu Principal",
    dashboard: "Tableau de bord",
    overview: "Aperçu",
    feedbackHub: "Hub Retours",
    knowledgeAssistant: "Assistant Produit",
    historyReports: "Historique & Rapports",
    settings: "Paramètres",
    searchPlaceholder: "Rechercher modules, actions...",
    workspaceTitle: "Espace Intelligence Produit",
    workspaceSubtitle:
      "Importez les retours clients et passez de l'analyse à la planification IA et au rapport final.",
    profileSettingsTitle: "Profil & Paramètres",
    profileSettingsSubtitle:
      "Gérez votre profil, vos préférences IA et la configuration du système.",
    saveChanges: "Enregistrer",
    cancel: "Annuler",
    changesSaved: "Modifications enregistrées",
    historyTitle: "Historique & Rapports",
    historySubtitle:
      "Consultez les analyses passées, les rapports exportés et l'historique Jira.",
  },
  German: {
    mainMenu: "Hauptmenü",
    dashboard: "Dashboard",
    overview: "Übersicht",
    feedbackHub: "Feedback-Hub",
    knowledgeAssistant: "Wissensassistent",
    historyReports: "Verlauf & Berichte",
    settings: "Einstellungen",
    searchPlaceholder: "Module, Aktionen suchen...",
    workspaceTitle: "Produkt-Intelligenz-Arbeitsbereich",
    workspaceSubtitle:
      "Kundenfeedback hochladen und Analysen, KI-Planung sowie Abschlussberichte in einem Ablauf durchlaufen.",
    profileSettingsTitle: "Profil & Einstellungen",
    profileSettingsSubtitle:
      "Verwalten Sie Profil, KI-Arbeitsbereichseinstellungen und Systemkonfiguration.",
    saveChanges: "Änderungen speichern",
    cancel: "Abbrechen",
    changesSaved: "Änderungen gespeichert",
    historyTitle: "Verlauf & Berichte",
    historySubtitle:
      "Vergangene Feedback-Analysen, exportierte Berichte und Jira-Verlauf einsehen.",
  },
};
