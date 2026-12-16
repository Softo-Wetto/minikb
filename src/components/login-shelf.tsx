type Binder = {
  label: string;
  /** Spine width in rem. */
  width: number;
  /** Height as a share of the shelf. */
  height: number;
  tone?: "dark" | "light" | "client" | "accent";
};

// Orange and blue mean what they do in the app: our own articles, and clients.
const SHELVES: Binder[][] = [
  [
    { label: "Networking", width: 3.5, height: 88 },
    { label: "Wi-Fi", width: 2.5, height: 74, tone: "dark" },
    { label: "VPN", width: 2.25, height: 74, tone: "light" },
    { label: "Firewalls", width: 3, height: 82 },
    { label: "Switches", width: 2.5, height: 82, tone: "dark" },
    { label: "Client sites", width: 3.5, height: 90, tone: "client" },
    { label: "Cabling", width: 2.25, height: 70 },
    { label: "Phones", width: 2.75, height: 78, tone: "light" },
    { label: "Printers", width: 3, height: 86, tone: "dark" },
    { label: "Internet", width: 2.5, height: 76 },
    { label: "Remote access", width: 3.25, height: 88 },
    { label: "Meeting rooms", width: 2.75, height: 80, tone: "dark" },
    { label: "Cameras", width: 2.5, height: 72 },
    { label: "Suppliers", width: 3, height: 84, tone: "light" },
  ],
  [
    { label: "Email", width: 2.5, height: 76, tone: "light" },
    { label: "Backups", width: 3.25, height: 90 },
    { label: "Servers", width: 3, height: 84, tone: "dark" },
    { label: "How we do it", width: 3.75, height: 92, tone: "accent" },
    { label: "Onboarding", width: 2.75, height: 80 },
    { label: "Licences", width: 2.25, height: 72, tone: "dark" },
    { label: "Laptops", width: 3, height: 86 },
    { label: "Mobile devices", width: 2.5, height: 86, tone: "light" },
    { label: "Passwords", width: 3.25, height: 78, tone: "dark" },
    { label: "Client contacts", width: 3, height: 88, tone: "client" },
    { label: "Domains", width: 2.5, height: 74 },
    { label: "Certificates", width: 2.75, height: 82, tone: "dark" },
    { label: "File shares", width: 3, height: 90 },
    { label: "Accounts", width: 2.5, height: 76, tone: "light" },
  ],
  [
    { label: "Client assets", width: 3.25, height: 86, tone: "client" },
    { label: "Updates", width: 2.5, height: 76 },
    { label: "Monitoring", width: 3, height: 90, tone: "dark" },
    { label: "Incidents", width: 2.75, height: 80 },
    { label: "Checklists", width: 2.5, height: 72, tone: "light" },
    { label: "Scripts", width: 2.25, height: 84, tone: "dark" },
    { label: "Websites", width: 3.25, height: 88 },
    { label: "Hosting", width: 2.75, height: 78 },
    { label: "Databases", width: 3, height: 84, tone: "light" },
    { label: "Software", width: 2.5, height: 74, tone: "dark" },
    { label: "Warranties", width: 3, height: 90 },
    { label: "Templates", width: 2.75, height: 80, tone: "dark" },
    { label: "Runbooks", width: 3.25, height: 86 },
    { label: "Archive", width: 2.5, height: 72, tone: "light" },
  ],
];

/** Decoration for the sign-in page: shelves of binders, one for each kind of document. */
export default function LoginShelf() {
  return (
    <div className="login-shelves" aria-hidden="true">
      {SHELVES.map((shelf, row) => (
        <div key={row} className="login-shelf">
          {shelf.map((binder, index) => (
            <div
              key={binder.label}
              className="login-binder"
              data-tone={binder.tone}
              style={{
                width: `${binder.width}rem`,
                flexGrow: binder.width,
                height: `${binder.height}%`,
                animationDelay: `${row * 70 + index * 28}ms`,
              }}
            >
              <span className="login-binder-label">{binder.label}</span>
              <span className="login-binder-ring" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
