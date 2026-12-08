// /embed/case/<id> where it stands: a website's <iframe>, or a Telegram Mini App (a bot message's button opens the case
// inside Telegram). The keys never act inside the frame: a wallet extension does not reach into another site's frame,
// and the frame's storage is partitioned from pnl.meme's, so sign-in and wallet live on PNL itself, top level.
//   website iframe: each key is a plain link that opens PNL in a new tab (target=_blank in the markup); nothing here.
//   Telegram: links cannot open tabs from a Mini App, so each press goes through Telegram.WebApp.openLink, which opens
//     PNL in the phone's browser. A trade key lands on the coin with `do=<action>`: X's sign-in (Privy, the PNL wallet),
//     then the ticket, where the amount and the confirm are the viewer's. The Telegram script is loaded only when Telegram
//     opened the page (it passes tgWebAppData or tgWebAppPlatform in the hash), so a website's frame never loads it.
//     Nothing from Telegram's initData is trusted or sent anywhere: it is not read.
type TgWebApp = { ready(): void; expand(): void; openLink(url: string, o?: { try_instant_view?: boolean }): void; platform?: string; colorScheme?: "light" | "dark"; HapticFeedback?: { impactOccurred(s: "light" | "medium" | "heavy"): void } };
const inTelegram = /[#&]tgWebAppData=/.test(location.hash) || /[#&]tgWebAppPlatform=/.test(location.hash);

const load = (src: string) => new Promise<void>((done, fail) => {
  const s = document.createElement("script"); s.src = src; s.async = true; s.onload = () => done(); s.onerror = () => fail(new Error(`no ${src}`)); document.head.append(s);
});

if (inTelegram) {
  load("https://telegram.org/js/telegram-web-app.js").then(() => {
    const tg = (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp;
    if (!tg) return;
    tg.ready(); tg.expand();
    if (tg.colorScheme && !new URLSearchParams(location.search).has("theme")) document.documentElement.dataset.theme = tg.colorScheme;
    document.documentElement.dataset.host = "telegram";
    document.addEventListener("click", (e) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.dataset.action === "share") return; // SHARE keeps its own path (the share sheet or a copied link)
      e.preventDefault();
      tg.HapticFeedback?.impactOccurred("light");
      tg.openLink(a.href, { try_instant_view: false });
    }, true);
  }, () => { /* without the script the keys stay plain links: Telegram opens them itself */ });
}
