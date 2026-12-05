// English UI strings. `{name}` placeholders are filled by t(key, vars).
const en = {
  liveQueue: "Live queue",
  live: "Live",
  reconnecting: "Reconnecting…",
  queueOpen: "Queue open",
  queueClosed: "Queue closed",
  rushHour: "Rush hour",
  full: "Full",

  waiting: "Waiting",
  waitTime: "Wait time",
  estWait: "Est. wait",
  chairs: "Chairs {busy}/{total}",
  aheadOfYou: "Ahead of you",
  you: "You",

  unitNow: "Now",
  unitMin: "min",
  unitH: "h",

  status_waiting: "Waiting",
  status_called: "Called",
  status_in_service: "In chair",
  status_done: "Done",
  status_no_show: "No-show",
  status_cancelled: "Left queue",

  joinTitle: "Join the queue",
  joinSubtitle: "Get a token now and we'll tell you when it's your turn.",
  yourName: "Your name",
  whatsappNumber: "WhatsApp number",
  phonePlaceholder: "0300 1234567",
  joinButton: "Join queue",
  joining: "Joining…",
  privacyNote: "Your number is only used to tell you when it's your turn. Other customers never see it.",
  closedMessage: "The queue is closed right now. Please check back later.",
  nobodyWaiting: "No one is waiting. Join now and walk straight in.",

  error_name: "Please enter your name.",
  error_phone: "Please enter a Pakistani mobile number, e.g. 0300 1234567.",
  error_closed: "Sorry, the queue is closed right now.",
  error_full: "Sorry, the queue is full right now. Please try again a little later.",
  error_rate: "Too many tries. Please wait a few minutes and try again.",
  error_generic: "Something went wrong. Please try again.",

  yourToken: "Your token",
  ticketWaiting: "You're in the queue",
  ticketCalled: "Your turn! {chair}",
  ticketInService: "You're in the chair. Enjoy!",
  ticketDone: "All done. Thanks for visiting!",
  ticketNoShow: "We called your token but couldn't find you.",
  ticketCancelled: "You left the queue.",
  ticketExpired: "This ticket is no longer active. Tickets only last for the day you joined.",
  joinAgain: "Join the queue again",
  queueList: "Queue",

  getReadyTitle: "Get ready!",
  getReadyBody: "Only {ahead} ahead of you. Please start heading to the salon.",
  getReadyNext: "You're next! Please come to the salon now.",
  yourTurnTitle: "Your turn",
  yourTurnBody: "Please come in.",
  yourTurnChair: "{chair}",
  imComing: "OK, I'm coming",

  leaveQueue: "Leave queue",
  leaveConfirm: "Leave the queue? You'll lose your place.",
  leaveYes: "Yes, leave",
  leaveNo: "Stay in queue",
  leaving: "Leaving…",

  alertsTitle: "Get an alert when it's your turn",
  alertsBody: "Keep this page open. We'll also ping you on this phone.",
  alertsAllow: "Turn on alerts",
  alertsLater: "Not now",

  notifySoonTitle: "{token}: get ready",
  notifySoonBody: "Your turn is coming up. Please start heading to the salon.",
  notifyTurnTitle: "{token}: your turn is next",
  notifyTurnBody: "Please come to the salon. Chair: {chair}",
  titleTurn: "🔔 {token}: your turn!",
};

export default en;
export type Messages = typeof en;
export type MessageKey = keyof Messages;
