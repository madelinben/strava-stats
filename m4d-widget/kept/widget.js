// Three screens cycled by one button: Launch, Best efforts, Palette. The banner at the top shows the last deploy of the Strava stats site.
const M = Modifier, P = ColorProvider;
const REPO = "madelinben/strava-stats", SITE = "https://madelinben.github.io/strava-stats/", ART = SITE + "widget/";
const RUNS_URL = "https://api.github.com/repos/" + REPO + "/actions/workflows/pages.yml/runs?per_page=1&exclude_pull_requests=true";   // only the last run is shown: one run keeps the reply small
const PBS_URL = SITE + "data/running-pbs.json";
const WORKFLOW_URL = "https://github.com/" + REPO + "/actions/workflows/pages.yml";
const ORANGE = "#C2410C", RED = "#9F1D1D", WHITE = "#FFFFFF";   // fixed colours: the artwork behind them does not change with the palette
const PAL = { ground: ["#FFFFFF", "#1F1F1F"], ink: ["#1F1F1F", "#F5F5F5"], box: ["#FFE5D1", "#38281D"], accent: ["#C2410C", "#FFB27A"], onAccent: ["#FFFFFF", "#1F1F1F"] };
const THEMES = [["auto", "Auto", "sliders"], ["light", "Light", "sun"], ["dark", "Dark", "moon"]];
const SCREENS = ["Launch", "Best efforts", "Palette"], DISTANCES = ["5k", "10k", "21.1k"];
const paint = theme => Object.fromEntries(Object.entries(PAL).map(([k, [day, night]]) => [k, theme === "light" ? P(day, day) : theme === "dark" ? P(night, night) : P(day, night)]));   // light or dark forces one side
const WALK = "M12.4 3.6A1.2 1.2 0 1 1 10 3.6A1.2 1.2 0 1 1 12.4 3.6ZM5.6 10.4L7 7.6L10.2 6.8L12.2 9.6L14.6 10.4M10.2 6.8L9 11.4L11.8 13.6L12.4 17.4M9 11.4L8.2 14.4L6 17.2";
const SHOW_DONE = 10 * 60000, DAY = 20 * 3600000, BACK = 3 * 60000;
const R = RoundedCornerShape(16), middle = { verticalAlignment: Alignment.CenterVertically };
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...more });
const ago = (now, t) => { const m = Math.max(0, Math.floor((now - t) / 60000)); return m < 1 ? "now" : m < 60 ? m + "m" : m < 1440 ? Math.floor(m / 60) + "h" : Math.floor(m / 1440) + "d"; };
const stateOf = last => (!last ? "none" : last.s !== "completed" ? "run" : last.c === "success" ? "ok" : "bad");
const ICON = { none: "clock", run: "arrowsClockwise", ok: "checkCircleFilled", bad: "warningCircle" };
const picture = (file, m = M.matchParentSize()) => Image(ART + file, m, { contentScale: ContentScale.Crop });

widget = {
  initialState: { runs: [], pbs: [], pbAt: 0, screen: 0, theme: "auto", edit: false },
  refreshMinutes: 15,
  actions: {
    next(ctx) { ctx.state.screen = (ctx.state.screen + 1) % 3; ctx.state.edit = false; },
    edit(ctx) { ctx.state.edit = true; },
    close(ctx) { ctx.state.edit = false; },
    theme(ctx, a) { if (THEMES.some(t => t[0] === a?.t)) ctx.state.theme = a.t; },
  },
  leftOut: { small: ["edit", "close"], tall: ["edit", "close"] },
  timeline(ctx) {   // the check icon goes back to the runner 10 minutes after a deploy; the redeploy question and the other screens give way to Launch
    const l = ctx.state.runs[0], at = l && l.s === "completed" && l.c === "success" ? l.t + SHOW_DONE : 0;
    return [...(at > ctx.now ? [{ at: at + 1000, state: {} }] : []), ...(ctx.state.edit || ctx.state.screen ? [{ at: ctx.now + (ctx.state.edit ? 60000 : BACK), state: { edit: false, screen: ctx.state.edit ? ctx.state.screen : 0 } }] : [])];
  },
  async load(ctx) {
    const r = await fetch(RUNS_URL, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error("GitHub " + r.status);
    const d = await r.json();
    ctx.state.runs = (d.workflow_runs ?? []).slice(0, 1).map(x => ({ s: x.status, c: x.conclusion, t: Date.parse(x.updated_at), u: x.html_url }));
    if (ctx.now - ctx.state.pbAt < DAY) return;   // the best efforts change once a day at most: one request a day
    try {
      const p = await fetch(PBS_URL);
      if (!p.ok) throw new Error("pbs " + p.status);
      ctx.state.pbs = ((await p.json()).pbs ?? []).slice(0, 3).map(x => ({ label: x.label, value: x.value }));
      ctx.state.pbAt = ctx.now;
    } catch (e) { ctx.state.pbAt = ctx.now - DAY + 3600000; }   // not there yet: try again in an hour
  },
  render(ctx) {
    const S = ctx.state, K = paint(S.theme), W = ctx.width, H = ctx.height, E = edge(ctx), inner = W - 2 * E, scr = S.screen % 3;
    const last = S.runs[0], st = stateOf(last), fresh = st === "ok" && ctx.now - last.t < SHOW_DONE;
    const flat = H < 160, row3 = W >= 200 && H < 280, canEdit = scr === 0 && inner >= 210, editing = S.edit && canEdit;
    const bh = H >= 250 ? 56 : H < 190 ? 44 : 48, dots = !flat && H >= 190, bodyH = H - 2 * E - bh - 8 - (dots ? 14 : 0);
    const mark = st === "run" ? "arrowsClockwise" : st === "bad" ? "warningCircle" : fresh ? "checkCircleFilled" : null;   // the Parkrun tile: state while it matters, else the runner
    const stamp = last ? " · " + ago(ctx.now, last.t) : "", full = { none: "Checking", run: "Deploying", ok: "Live" + stamp, bad: "Failed" + stamp }[st], short = { none: "Wait", run: "Sync", ok: "Live", bad: "Fail" }[st];
    const val = d => (S.pbs.find(p => p.label === d) || {}).value || "—";
    const tiles = scr === 0 ? [
      { art: true, says: "Parkrun events on the Strava stats site" + (mark ? ", deploy " + short : ""), url: SITE + "#/events", icon: mark ?? "walk", label: "Parkrun" },
      { says: "Get Out There free tools", url: "https://get-out-there.app/tools", icon: "wrench", label: "Tools" },
      { says: "Source code on GitHub", url: "https://github.com/" + REPO, icon: "gitBranch", label: "Repo" },
    ] : scr === 1 ? DISTANCES.map(d => ({ art: true, says: d + " best " + val(d), url: SITE, value: val(d), label: d }))
      : THEMES.map(([t, name, icon]) => ({ on: S.theme === t, says: name + " palette" + (S.theme === t ? ", chosen" : ""), act: action("theme", { t }), icon, label: name }));
    const glyph = (t, tint) => t.icon === "walk" ? Canvas(M.size(20), { viewport: [20, 20] }, d => d.drawPath({ path: Path(WALK), color: tint, style: Stroke({ width: 1.8, cap: StrokeCap.Round }) })) : Icon(t.icon, M.size(20), { bold: true, tint });
    const tile = (t, m, label) => {
      const ink = t.art ? WHITE : t.on ? K.onAccent : K.ink, tint = t.art ? WHITE : t.on ? K.onAccent : K.accent;
      let b = m.clip(R).background(t.art ? ORANGE : t.on ? K.accent : K.box);
      if (t.on) b = b.border(2, K.ink, R);
      const body = t.value ? [Text(t.value, M.fillMaxWidth().padding({ horizontal: 4 }), { fontSize: 15, fontWeight: FontWeight.Bold, color: ink, textAlign: TextAlign.Center, letterSpacing: 0, maxLines: 1, autoSize: TextAutoSize.StepBased({ minFontSize: 11, maxFontSize: 15 }) }), say(t.label, 13, FontWeight.SemiBold, ink)]
        : [glyph(t, tint), label ? say(t.label, 13, FontWeight.SemiBold, ink) : null];
      return Box(b.clickable(t.url ? openUrl(t.url) : t.act).semantics({ contentDescription: t.says }), { contentAlignment: Alignment.Center }, t.art ? picture("tile.png") : null,
        Column({ horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(4) }, body));
    };
    const rh = (bodyH - 16) / 3;   // Best efforts as three bars where the screen is not wide
    const bar = t => {
      const b = M.weight(1).fillMaxWidth().clip(R).background(ORANGE), size = [15, 13, 11].find(s => t.value.length * 0.6 * s + 44 <= inner - 20) ?? 11;
      const m = rh >= 32 ? b.clickable(openUrl(t.url)).semantics({ contentDescription: t.says }) : b.semantics({ contentDescription: t.says });
      return Box(m, { contentAlignment: Alignment.Center }, picture("tile.png"), rh >= 56
        ? Column({ horizontalAlignment: Alignment.CenterHorizontally }, say(t.value, 20, FontWeight.Bold, WHITE), say(t.label, 13, FontWeight.SemiBold, WHITE))
        : Row(M.fillMaxSize().padding({ horizontal: 10 }), { ...middle, horizontalArrangement: Arrangement.SpaceBetween }, say(t.label, 13, FontWeight.SemiBold, WHITE), say(t.value, size, FontWeight.Bold, WHITE, M, { fontFamily: FontFamily.Default })));
    };
    const disc = (icon, act, says) => FilledIconButton(M.size(40), { onClick: act, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: K.accent, contentColor: K.onAccent }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
    const nextBtn = disc("caretRight", action("next"), "Next screen: " + SCREENS[(scr + 1) % 3]), entry = disc("upload", action("edit"), "Redeploy strava-stats");
    const round = (icon, act, says) => Box(M.size(36).clip(CircleShape).background(WHITE).clickable(act).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, Icon(icon, M.size(20), { bold: true, tint: ORANGE }));
    const page = M.fillMaxSize().padding({ horizontal: E, vertical: E });
    const wrap = node => Surface({ color: K.ground, contentColor: K.ink }, node);
    if (flat) {
      if (editing) return wrap(Row(page, { horizontalArrangement: Arrangement.spacedBy(8) },
        Box(M.weight(1).fillMaxHeight().clip(R).background(ORANGE).clickable(openUrl(WORKFLOW_URL)).semantics({ contentDescription: "Redeploy strava-stats on GitHub" }), { contentAlignment: Alignment.Center },
          Column({ horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(4) }, Icon("upload", M.size(20), { bold: true, tint: WHITE }), say("Redeploy", 13, FontWeight.SemiBold, WHITE))),
        Box(M.weight(1).fillMaxHeight().clip(R).background(K.box).clickable(action("close")).semantics({ contentDescription: "Cancel" }), { contentAlignment: Alignment.Center },
          Column({ horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(4) }, Icon("x", M.size(20), { bold: true, tint: K.accent }), say("Cancel", 13, FontWeight.SemiBold, K.ink)))));
      const tw = (inner - (canEdit ? 96 : 48) - 24) / 3;
      return wrap(Row(page, { ...middle, horizontalArrangement: Arrangement.spacedBy(8) }, Row(M.weight(1).fillMaxHeight(), { horizontalArrangement: Arrangement.spacedBy(8) }, tiles.map(t => tile(t, M.weight(1).fillMaxHeight(), tw >= 56))), canEdit ? entry : null, nextBtn));
    }
    const bannerW = inner - 48 - (canEdit && !editing ? 48 : 0), compact = bannerW < 80, big = bannerW >= 140;
    const file = st === "run" ? "banner-run.png" : st === "bad" ? "banner-fail.png" : "banner-live.png";
    const plate = editing
      ? Row(M.weight(1).height(bh).clip(R).background(ORANGE).padding({ horizontal: 12 }), { ...middle, horizontalArrangement: Arrangement.spacedBy(8) },
        Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) }, say("strava-stats", 13, FontWeight.SemiBold, WHITE), say("Redeploy?", 20, FontWeight.Bold, WHITE)),
        round("upload", openUrl(WORKFLOW_URL), "Redeploy strava-stats on GitHub"), round("x", action("close"), "Cancel"))
      : Box(M.weight(1).height(bh).clip(R).background(st === "bad" ? RED : ORANGE).clickable(openUrl(last?.u ?? WORKFLOW_URL)).semantics({ contentDescription: "Last deploy: " + full }), { contentAlignment: Alignment.Center }, picture(file),
        compact ? Column({ horizontalAlignment: Alignment.CenterHorizontally }, Icon(ICON[st], M.size(16), { tint: WHITE }), say(short, 13, FontWeight.SemiBold, WHITE))
          : Row(M.fillMaxSize().padding({ horizontal: 12 }), { ...middle, horizontalArrangement: Arrangement.spacedBy(6) },
            Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) }, say("Last run", 13, FontWeight.SemiBold, WHITE), say(big ? full : short, bannerW >= 200 ? 20 : big ? 17 : 15, FontWeight.Bold, WHITE)),
            bannerW >= 190 ? Icon(ICON[st], M.size(20), { tint: WHITE, contentDescription: full }) : null));
    const head = Row(M.fillMaxWidth(), { ...middle, horizontalArrangement: Arrangement.spacedBy(8) }, plate, canEdit && !editing ? entry : null, editing ? null : nextBtn);
    const th = (bodyH - 8) / 2, labelled = th >= 44, lw = (inner - 8) / 2;
    const body = row3 ? Row(M.weight(1).fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(8) }, tiles.map(t => tile(t, M.weight(1).fillMaxHeight(), (inner - 16) / 3 >= 56 && bodyH >= 44)))
      : scr === 1 ? Column(M.weight(1).fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(8) }, tiles.map(bar))
        : Column(M.weight(1).fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(8) },
          Row(M.weight(1).fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(8) }, tile(tiles[0], M.weight(1).fillMaxHeight(), labelled && lw >= 56), tile(tiles[1], M.weight(1).fillMaxHeight(), labelled && lw >= 56)),
          tile(tiles[2], M.weight(1).fillMaxWidth(), labelled));
    const dotRow = Row(M.fillMaxWidth().height(6).semantics({ contentDescription: "Screen " + (scr + 1) + " of 3, " + SCREENS[scr] }), { ...middle, horizontalArrangement: Arrangement.spacedBy(6, Alignment.CenterHorizontally) },
      [0, 1, 2].map(i => Box(M.size(6).clip(CircleShape).background(i === scr ? K.accent : K.ink).alpha(i === scr ? 1 : 0.3))));
    return wrap(Column(page, { verticalArrangement: Arrangement.spacedBy(8) }, head, body, dots ? dotRow : null));
  },
};
