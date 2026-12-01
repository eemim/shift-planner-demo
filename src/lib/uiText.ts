// All user-facing UI strings live here, so the language is changed in one place.
// Date, number and slot formatting live here too, because they are part of the language.
import {
  CLEANING_HOURS,
  CONTRACTS,
  LEVELING_PERIOD_WEEKS,
  ORDER_MIN_LEAD_DAYS,
  PLAN_BLOCK_WEEKS,
  SLOTS,
} from './domain/constants';
import { isoWeekNumber, toUtcMs, type IsoDate } from './domain/dates';
import type { CandidatePriority } from './domain/offerCandidates';
import type { CascadeEvent, CascadeStatus, OfferStatus } from './domain/offerCascade';
import type { OrderStatus } from './domain/orderStatus';
import type { DayOffReason } from './domain/planSummary';
import type {
  ContractPct,
  EmployeeId,
  EventLogEntry,
  JobId,
  OfferRequestId,
  Order,
  OrderRejection,
  PlanStatus,
  Slot,
} from './domain/types';
import type { ScheduleViolation } from './domain/validator';
import type { InfeasibilityReason } from './solver/infeasibility';

const LOCALE = 'fi-FI';

// Domain numbers the texts mention, taken from the constants so the texts can't drift.
const LEAD_DAYS = String(ORDER_MIN_LEAD_DAYS);
const PERIOD_WEEKS = String(LEVELING_PERIOD_WEEKS);
const BLOCK_WEEKS = String(PLAN_BLOCK_WEEKS);
const WORKDAY_HOURS = String(CLEANING_HOURS * SLOTS.length);

const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  timeZone: 'UTC',
});

/** E.g. "ma 5.10.2026". UTC on both sides, so the viewer's time zone can't shift the day. */
export function formatDate(date: IsoDate): string {
  return dateFormat.format(toUtcMs(date));
}

/** E.g. "ma 5.10.", for column headers. */
export function formatShortDate(date: IsoDate): string {
  return shortDateFormat.format(toUtcMs(date));
}

const slotLabel: Readonly<Record<Slot, string>> = { AM: 'AP', PM: 'IP' };

/** E.g. "AP": aamupäivä (morning) or iltapäivä (afternoon). */
export function formatSlot(slot: Slot): string {
  return slotLabel[slot];
}

const listFormat = new Intl.ListFormat(LOCALE, { type: 'conjunction' });

/** E.g. "Petri, Leena ja Anna". */
export function formatList(items: readonly string[]): string {
  return listFormat.format(items);
}

const hoursFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const balanceFormat = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});

/** E.g. "80%". */
export function formatContract(contractPct: ContractPct): string {
  return `${String(contractPct)}%`;
}

/** E.g. "37,5". */
export function formatHours(hours: number): string {
  return hoursFormat.format(hours);
}

/** E.g. "+4", "−7,5" or "0": a balance always shows its sign. */
export function formatBalance(hours: number): string {
  return balanceFormat.format(hours);
}

/** E.g. "vko 41": the calendar (ISO) week of `date`, as Finnish calendars number weeks. */
export function formatWeek(date: IsoDate): string {
  return `vko ${String(isoWeekNumber(date))}`;
}

/** E.g. "vko 41–43": a plan block in calendar weeks. */
export function formatPlanWeeks(startDate: IsoDate, endDate: IsoDate): string {
  return `vko ${String(isoWeekNumber(startDate))}–${String(isoWeekNumber(endDate))}`;
}

const planStatus: Readonly<Record<PlanStatus, string>> = {
  draft: 'Luonnos',
  approved: 'Hyväksytty',
};

const priorityLabel: Readonly<Record<CandidatePriority, string>> = {
  same_day: 'vain yksi siivous',
  behind_target: 'taseessa tilaa',
  part_time: 'osa-aikainen, vapaapäivä',
  full_time: 'kokoaikainen, tasausvapaa',
};

const orderRejection: Readonly<Record<OrderRejection, string>> = {
  unknown_customer: 'tuntematon asiakas',
  weekend: 'viikonloppuisin ei siivota',
  too_soon: `alle ${LEAD_DAYS} päivää etukäteen`,
  already_booked: 'asiakkaalla on jo siivous tässä vuorossa',
};

/** The names an event log line needs; `DisplayNames` provides them. */
export interface EventLogNames {
  employee: (employeeId: EmployeeId) => string;
  employeeList: (employeeIds: readonly EmployeeId[]) => string;
  offerRequest: (requestId: OfferRequestId) => string;
  order: (order: Order) => string;
}

// Lines name workers after a colon where Finnish verbs would have to agree with a list.
function describeCascadeEvent(event: CascadeEvent, names: EventLogNames): string {
  switch (event.kind) {
    case 'group_offered':
      return `tarjottu ryhmälle ${String(event.groupIndex + 1)} (${priorityLabel[event.group.priority]}): ${names.employeeList(event.group.employeeIds)}.`;
    case 'offer_accepted':
      return `${names.employee(event.employeeId)} hyväksyi tarjouksen.`;
    case 'offer_declined':
      return `${names.employee(event.employeeId)} kieltäytyi.`;
    case 'offers_filled':
      return `tarjous suljettu, vuoro jo täytetty: ${names.employeeList(event.employeeIds)}.`;
    case 'awaiting_approval':
      return `odottaa toimiston hyväksyntää: ${names.employeeList(event.employeeIds)}.`;
    case 'acceptances_approved':
      return `toimisto hyväksyi: ${names.employeeList(event.employeeIds)}.`;
    case 'acceptances_rejected':
      return `toimisto hylkäsi: ${names.employeeList(event.employeeIds)}.`;
    case 'offers_reopened':
      return `tarjottu uudelleen: ${names.employeeList(event.employeeIds)}.`;
    case 'unfilled':
      // Only extra work can end with a lone volunteer: it has two places, so one name.
      return event.volunteers.length > 0
        ? `vain ${names.employeeList(event.volunteers)} hyväksyi tarjouksen, tekijöitä jäi puuttumaan; toimisto selvittää.`
        : 'kukaan ei ottanut vuoroa; toimisto selvittää.';
  }
}

export const strings = {
  appTitle: 'Siivousvuorojen suunnittelu',
  cancel: 'Peruuta',
  close: 'Sulje',
  appSubtitle: 'Demo – kotisiivoustiimin vuorosuunnittelu',
  storageUnavailable:
    'Selaimesi estää paikallisen tallennuksen, joten muutokset säilyvät vain sivun uudelleenlataukseen asti.',
  clock: {
    label: 'Simuloitu päivä',
    plusOneDay: '+1 päivä',
    plusOneWeek: '+1 viikko',
    resetDemo: 'Palauta demo',
  },
  todo: {
    heading: 'Tehtävät',
    empty: 'Kaikki hoidettu. Siirry eteenpäin nähdäksesi, mitä seuraavaksi tapahtuu.',
    label: {
      schedule: 'Vuorolista',
      sickCall: 'Sairasloma',
      order: 'Kertatilaus',
      approval: 'Odottaa hyväksyntääsi',
      unfilled: 'Ei tekijää',
      offering: 'Odottaa työntekijöitä',
    },
    sickCallTitle: (employee: string) => `${employee} ilmoittautui sairaaksi`,
    sickCallBody: (dates: string, coverRequests: number) =>
      coverRequests === 0
        ? `Poissa ${dates}. Näille päiville ei ole julkaistua työtä, joten sijaista ei tarvita.`
        : `Poissa ${dates}. Sijaistarjoukset ${String(coverRequests)} päivälle lähetettiin vapaille työntekijöille.`,
    extraWorkTitle: (customer: string) => `Lisätyö: ${customer}`,
    extraWorkBody: (cleaning: string) =>
      `${cleaning} osuu julkaistulle viikolle, joten se tarjotaan vapaille työntekijöille. Kaksi vapaaehtoista tekee sen parina.`,
    extraWorkLastOffer: (volunteers: string) =>
      `Edellinen tarjous: vain ${volunteers} hyväksyi tarjouksen, yksi tekijä puuttui. Uusi tarjous alkaa ryhmästä 1.`,
    offerExtraWork: 'Tarjoa lisätyönä',
    undoOfferStep: '↶ Peru viimeisin tarjousvaihe',
    newOrderTitle: (customer: string) => `Uusi tilaus: ${customer}`,
    newOrderBody: (cleaning: string) =>
      `${cleaning}. Viikkoa ei ole vielä suunniteltu, joten seuraava vuorolista sisältää sen.`,
  },
  planCard: {
    firstBlockTitle: (weeks: string) => `Suunnittele ensimmäinen vuorolista: ${weeks}`,
    firstBlockBody: (from: string, to: string) =>
      `Mitään ei ole vielä suunniteltu. Vuorot suunnitellaan automaattisesti ajalle ${from} – ${to} kaikille työntekijöille.`,
    nextBlockTitle: (weeks: string) => `Uusi vuorolista tehtävä: ${weeks}`,
    nextBlockBody: (from: string, to: string) =>
      `Luo ${from} – ${to} nyt, jotta työntekijät näkevät vuoronsa hyvissä ajoin.`,
    draftTitle: (weeks: string) => `Hyväksy luonnos: ${weeks}`,
    draftBody: (version: number, createdAt: string) =>
      `Versio ${String(version)}, luotu ${createdAt}. Muokkaa päivää napsauttamalla sitä vuorolistassa.`,
    generateAgain: 'Luo uudelleen',
    approve: 'Hyväksy',
    draftViolations: (count: number) =>
      count === 1
        ? 'Luonnoksessa on 1 huomautus:'
        : `Luonnoksessa on ${String(count)} huomautusta:`,
    confirmApprove: 'Hyväksytäänkö luonnos huomautuksista huolimatta?',
    approveAnyway: 'Hyväksy silti',
    confirmRegenerate:
      'Luonnosta on muokattu käsin. Uudelleen luominen korvaa luonnoksen ja hylkää muokkaukset.',
    regenerateAnyway: 'Korvaa luonnos',
    ordersMissingFromDraft: (orders: string) =>
      `Tilattu luonnoksen luomisen jälkeen: ${orders}. Luo uudelleen, niin ne tulevat mukaan.`,
  },
  generating: {
    button: 'Luo vuorolista',
    solving: 'Luodaan…',
    outcome: {
      planned: 'Uusi luonnos luotiin.',
      plannedNotProven:
        'Uusi luonnos luotiin. Aikaraja keskeytti haun, joten hieman parempi suunnitelma voi olla olemassa.',
      infeasible: 'Tälle jaksolle ei ole kelvollista vuorolistaa:',
      invalid:
        'Automaattinen suunnittelu tuotti virheellisen vuorolistan, joten sitä ei tallennettu. Ilmoitathan tästä.',
      failed: (reason: string) => `Automaattinen suunnittelu epäonnistui: ${reason}`,
      outdated: 'Demo muuttui vuorolistan luomisen aikana. Luo vuorolista uudelleen.',
    },
    infeasibilityReason: (reason: InfeasibilityReason): string => {
      switch (reason.kind) {
        case 'not_enough_workers':
          return `${formatDate(reason.date)} ${formatSlot(reason.slot)}: tarvitaan ${String(reason.needed)} työntekijää, saatavilla ${String(reason.available)}.`;
        case 'not_enough_workdays':
          return `${formatWeek(reason.weekStart)}: tarvitaan ${String(reason.needed)} työpäivää, sopimukset sallivat ${String(reason.available)}.`;
        case 'unknown':
          return 'Yksittäistä syytä ei löytynyt; säännöt yhdessä eivät jätä kelvollista vuorolistaa.';
      }
    },
  },
  views: {
    label: 'Näkymät',
    schedule: 'Vuorolista',
    balances: 'Saldot',
    orders: 'Tilaukset',
  },
  scheduleView: {
    empty: `Vuorolistaa ei vielä ole. Luo ensimmäiset ${BLOCK_WEEKS} viikkoa Tehtävät-sarakkeesta.`,
    status: planStatus,
    approvedInfo: (approvedAt: string) =>
      `Julkaistu ${approvedAt}. Enää vain hyväksytty sijaisuus tai lisätyö muuttaa sitä.`,
    draftInfo: (version: number, createdAt: string) =>
      `Versio ${String(version)}, luotu ${createdAt}. Valitse päivä vaihtaaksesi tekijää tai siirtääksesi vuoroja.`,
    generateEarly: (weeks: string) => `Luo ${weeks} nyt`,
    periodPlanned: `Tasoittumisjakson kaikki ${PERIOD_WEEKS} viikkoa on suunniteltu. Demo kattaa yhden jakson, joten enempää ei luoda.`,
    tabsLabel: 'Suunnitelmajaksot',
    weekNavLabel: 'Viikko',
    previousWeek: 'Edellinen viikko',
    nextWeek: 'Seuraava viikko',
    weekDates: (from: string, to: string) => `${from} – ${to}`,
    today: 'Tänään',
    employee: 'Työntekijä',
    hoursThisWeek: (hours: string) => `${hours} h tällä viikolla`,
    slotTime: (start: string, end: string) => `${start}–${end}`,
    partner: (partnerName: string) => `pari: ${partnerName}`,
    partnerSick: (partnerName: string) => `pari: ${partnerName} (sairas, sijainen tarvitaan)`,
    off: 'Vapaa',
    dayOff: {
      weekend: 'viikonloppu',
      contract: 'sopimus',
      leveling: 'tasausvapaa',
      sick: 'Sairas',
    } satisfies Record<DayOffReason, string>,
    legend: {
      contracts: 'Sopimukset:',
      slots: (am: string, pm: string) =>
        `Vuorot: ${formatSlot('AM')} ${am}, ${formatSlot('PM')} ${pm}`,
      pairs: 'Sama väri samana päivänä: työntekijät siivoavat yhdessä.',
      offDays: `Vapaa (sopimus): sopimuksen mukaiset vapaapäivät. Vapaa (tasausvapaa): ${WORKDAY_HOURS} tunnin työpäivistä kertyvä ylimäärä annetaan vapaina, jotta ${PERIOD_WEEKS} viikon tunnit vastaavat tavoitetta.`,
    },
  },

  editDialog: {
    kicker: 'Muokkaa luonnosta',
    title: (employeeName: string, date: string) => `${employeeName}, ${date}`,
    current: 'Nyt',
    swapHeading: 'Vaihda toisen työntekijän kanssa',
    swapHelp:
      'Työntekijät vaihtavat paikkaa koko päiväksi. Jos toinen on vapaalla, hän ottaa tämän päivän.',
    swapWith: 'Vaihda',
    swapOption: (name: string, partnerName: string | null) =>
      partnerName === null ? `${name} – vapaalla tänä päivänä` : `${name} – pari: ${partnerName}`,
    moveHeading: 'Siirrä työ toiselle parille',
    moveHelp: 'Työ siirtyy parille, joka on jo töissä sinä päivänä.',
    moveJob: (jobLabel: string) => `Siirrä ${jobLabel} parille`,
    choose: 'Valitse…',
    pair: (firstName: string, secondName: string) => `${firstName} & ${secondName}`,
    result: 'Tulos',
    swapSummary: (employeeName: string, otherName: string, date: string) =>
      `${employeeName} ja ${otherName} vaihtavat paikkaa ${date}.`,
    moveSummary: (jobLabel: string, pairLabel: string) =>
      `${jobLabel} siirtyy parille ${pairLabel}.`,
    noRuleBroken: 'Ei huomautettavaa.',
    rulesBroken: 'Muutos aiheuttaa nämä huomautukset:',
    apply: 'Tee muutos',
    applyAnyway: 'Tee muutos silti',
  },

  jobLabel: (customerName: string, date: string, slot: Slot) =>
    `${customerName} ${date} ${formatSlot(slot)}`,
  offerRequestTitle: {
    sickCover: (absentWorker: string, date: string) => `Sijaisuus: ${absentWorker}, ${date}`,
    extraWork: (customers: string, date: string) => `Lisätyö: ${customers}, ${date}`,
  },
  violations: {
    describe: (
      violation: ScheduleViolation,
      employeeName: (employeeId: EmployeeId) => string,
      jobLabel: (jobId: JobId) => string,
    ): string => {
      switch (violation.rule) {
        case 'job_unassigned':
          return `${jobLabel(violation.jobId)}: ei paria.`;
        case 'job_assigned_twice':
          return `${jobLabel(violation.jobId)} on annettu useammalle parille.`;
        case 'unknown_job':
          return `Vuoro viittaa työhön, joka ei kuulu tähän suunnitelmaan (${violation.jobId}).`;
        case 'unknown_worker':
          return `${jobLabel(violation.jobId)} on annettu tuntemattomalle työntekijälle (${violation.employeeId}).`;
        case 'same_worker_twice':
          return `${jobLabel(violation.jobId)}: ${employeeName(violation.employeeId)} on parin molemmat jäsenet.`;
        case 'worker_double_booked':
          return `${employeeName(violation.employeeId)}: kaksi siivousta ${formatShortDate(violation.date)} ${formatSlot(violation.slot)}.`;
        case 'pair_split':
          return `${employeeName(violation.employeeId)}: pari vaihtuu päivän aikana ${formatShortDate(violation.date)}.`;
        case 'absent_worker_assigned':
          return `${employeeName(violation.employeeId)} on poissa ${formatShortDate(violation.date)}, mutta hänellä on töitä.`;
        case 'weekly_cap_exceeded':
          return `${employeeName(violation.employeeId)}: ${String(violation.workdays)} työpäivää (${formatWeek(violation.weekStart)}); sopimus sallii ${String(violation.cap)}.`;
      }
    },
  },
  ordersPanel: {
    heading: 'Kertatilaukset',
    description: `Tilauksen on tultava vähintään ${LEAD_DAYS} päivää etukäteen. Tilaus viikolle, jota ei ole vielä suunniteltu, tulee seuraavaan vuorolistaan. Julkaistun viikon tilaus tarjotaan vapaille työntekijöille lisätyönä.`,
    empty: 'Kertatilauksia ei vielä ole. Niitä saapuu simuloitujen päivien kuluessa.',
    customer: 'Asiakas',
    cleaning: 'Siivous',
    received: 'Vastaanotettu',
    status: 'Tila',
    cleaningTime: (date: string, slot: Slot) => `${date} ${formatSlot(slot)}`,
    new: 'Uusi',
    offered: {
      chip: 'Tarjottu lisätyönä',
      help: 'Odottaa vapaaehtoisia – katso Tehtävät.',
    },
    statusChip: (status: OrderStatus): string => {
      switch (status.kind) {
        case 'pending':
          return 'Odottaa';
        case 'planned':
          return status.planStatus === 'draft' ? 'Luonnoksessa' : 'Julkaistu';
        case 'missing_from_draft':
          return 'Puuttuu luonnoksesta';
        case 'extra_work':
          return 'Lisätyö';
      }
    },
    statusHelp: (status: OrderStatus): string => {
      switch (status.kind) {
        case 'pending':
          return 'Seuraava vuorolista sisältää sen.';
        case 'planned':
          return status.planStatus === 'draft'
            ? 'Luonnoksessa, odottaa hyväksyntää.'
            : 'Julkaistussa vuorolistassa.';
        case 'missing_from_draft':
          return 'Tilattu luonnoksen luomisen jälkeen – luo uudelleen, niin se tulee mukaan.';
        case 'extra_work':
          return 'Osuu julkaistulle viikolle – tarjoa se lisätyönä Tehtävistä.';
      }
    },
  },

  offerCard: {
    status: (status: CascadeStatus, groupNumber: number, volunteers: string): string => {
      switch (status) {
        case 'offering':
          return `Tarjottu ryhmälle ${String(groupNumber)}, odotetaan vastauksia.`;
        case 'awaiting_approval':
          return `Vuoro otettu vastaan: ${volunteers}. Odottaa hyväksyntääsi.`;
        case 'approved':
          return `Hyväksytty: ${volunteers}. Vuorolista ja saldot on päivitetty.`;
        case 'unfilled':
          // Only extra work can end with a lone volunteer: it has two places, so one name.
          return volunteers
            ? `Vain ${volunteers} hyväksyi tarjouksen, yksi tekijä puuttui. Järjestä työ itse tai tarjoa se uudelleen.`
            : 'Kukaan ei ottanut vuoroa. Järjestä työ itse.';
      }
    },
    placesTaken: (taken: number, places: number) =>
      `${String(taken)}/${String(places)} paikkaa täytetty.`,
    group: (groupNumber: number, priority: CandidatePriority) =>
      `Ryhmä ${String(groupNumber)}: ${priorityLabel[priority]}`,
    offerStatus: {
      pending: 'tarjottu',
      accepted: 'hyväksyi',
      declined: 'kieltäytyi',
      filled: 'jo täytetty',
      rejected: 'toimisto hylkäsi',
    } satisfies Record<OfferStatus, string>,
    notOffered: 'ei vielä tarjottu',
    simulated: 'Työntekijöiden vastaukset simuloidaan tässä.',
    accepts: 'Hyväksyy',
    declines: 'Kieltäytyy',
    acceptsLabel: (employee: string) => `${employee} hyväksyy`,
    declinesLabel: (employee: string) => `${employee} kieltäytyy`,
    closedHeading: (count: number) => `Päättyneet tarjoukset (${String(count)})`,
    noWarnings: 'Ei huomautettavaa.',
    warnings: 'Hyväksyminen aiheuttaa nämä huomautukset:',
    approve: 'Hyväksy',
    approveAnyway: 'Hyväksy silti',
    reject: 'Hylkää',
  },
  eventLog: {
    heading: 'Tapahtumaloki',
    open: (count: number) => `Tapahtumaloki (${String(count)})`,
    order: 'Uusin päivä ensin, tapahtumajärjestyksessä.',
    empty: 'Mitään ei ole vielä tapahtunut. Tilaukset, sairaslomat ja tarjoukset kirjataan tänne.',
    describe: (entry: EventLogEntry, names: EventLogNames): string => {
      switch (entry.kind) {
        case 'order_received':
          return `Uusi kertatilaus: ${names.order(entry.order)}.`;
        case 'order_rejected':
          return `Tilaus hylätty: ${names.order(entry.order)}, ${orderRejection[entry.reason]}.`;
        case 'sick_reported':
          return `${names.employee(entry.employeeId)} ilmoittautui sairaaksi: ${entry.dates.map(formatShortDate).join(', ')}.`;
        case 'offer_progress':
          return `${names.offerRequest(entry.requestId)}: ${describeCascadeEvent(entry.event, names)}`;
      }
    },
  },

  balancePanel: {
    heading: 'Työaikasaldo',
    description: `Suunnitellut tunnit sopimuksen tavoitteeseen verrattuna, viikoittain ja ${PERIOD_WEEKS} viikon tasoittumisjaksolle. Työpäivä on ${WORKDAY_HOURS} tuntia, joten ${formatHours(CONTRACTS[100].weeklyTargetHours)} tunnin viikkotyöaika tasataan ${PERIOD_WEEKS} viikon jaksossa tasausvapailla.`,
    employee: 'Työntekijä',
    thisWeek: 'tämä viikko',
    period: `${PERIOD_WEEKS} viikkoa`,
    ofTarget: (target: string) => `/ ${target}`,
    balanceToDate: 'Saldo tähän asti',
    projectedBalance: 'Ennuste jakson lopussa',
    legend: {
      toDate: 'Saldo tähän asti: ennen tätä päivää tehdyt tunnit miinus tähänastinen tavoite.',
      projected: `Ennuste: tehdyt tunnit sekä hyväksytty ja luonnosvuorolista, miinus ${PERIOD_WEEKS} viikon tavoite. Punainen on tavoitteesta jäljessä.`,
    },
  },
} as const;
