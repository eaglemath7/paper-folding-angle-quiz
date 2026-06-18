const svg = document.querySelector("#foldStage");
const shapeName = document.querySelector("#shapeName");
const difficulty = document.querySelector("#difficulty");
const categoryName = document.querySelector("#categoryName");
const questionText = document.querySelector("#questionText");
const stepText = document.querySelector("#stepText");
const answerForm = document.querySelector("#answerForm");
const answerInput = document.querySelector("#answerInput");
const feedback = document.querySelector("#feedback");
const foldBtn = document.querySelector("#foldBtn");
const unfoldBtn = document.querySelector("#unfoldBtn");
const hintBtn = document.querySelector("#hintBtn");
const nextBtn = document.querySelector("#nextBtn");
const chips = document.querySelectorAll(".chip");

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

const TAU = Math.PI * 2;
let currentPool = "basic";
let currentProblem = null;
let solved = false;

const shapes = [
  {
    id: "triangle",
    name: "정삼각형",
    pool: "regular",
    difficulty: "기본",
    baseAngle: 60,
    points: regularPolygon(3, 175, -90),
  },
  {
    id: "square",
    name: "정사각형",
    pool: "regular",
    difficulty: "기본",
    baseAngle: 90,
    points: regularPolygon(4, 175, -45),
  },
  {
    id: "hexagon",
    name: "정육각형",
    pool: "regular",
    difficulty: "기본",
    baseAngle: 120,
    points: regularPolygon(6, 170, 30),
  },
  {
    id: "rectangle",
    name: "직사각형",
    pool: "quad",
    difficulty: "보통",
    baseAngle: 90,
    points: [
      point(-190, -115),
      point(190, -115),
      point(190, 115),
      point(-190, 115),
    ],
  },
  {
    id: "rhombus",
    name: "마름모",
    pool: "quad",
    difficulty: "보통",
    baseAngle: 120,
    points: [
      point(-189, -109),
      point(63, -109),
      point(189, 109),
      point(-63, 109),
    ],
  },
  {
    id: "parallelogram",
    name: "평행사변형",
    pool: "quad",
    difficulty: "도전",
    baseAngle: 120,
    points: [
      point(-210, -105),
      point(95, -105),
      point(210, 105),
      point(-95, 105),
    ],
  },
  {
    id: "pentagon",
    name: "정오각형",
    pool: "challenge",
    difficulty: "도전",
    baseAngle: 108,
    points: regularPolygon(5, 172, -90),
  },
];

const foldTypes = [
  {
    id: "half",
    label: "각을 반으로 접기",
    divisor: 2,
    foldFractions: [1 / 2],
    explain: (angle, answer) => `${angle}°를 똑같이 둘로 나누면 ${answer}°예요.`,
  },
  {
    id: "third",
    label: "각을 삼등분하기",
    divisor: 3,
    foldFractions: [1 / 3, 2 / 3],
    explain: (angle, answer) => `${angle}°를 똑같이 셋으로 나누면 한 조각은 ${answer}°예요.`,
  },
  {
    id: "foldToThird",
    label: "이등분선까지 변을 접기",
    divisor: 4,
    foldFractions: [1 / 4],
    guideFractions: [1 / 2],
    foldDirection: "startToEnd",
    explain: (angle, answer) =>
      `${angle}°의 이등분선까지 변이 닿도록 접으면, 접은 선은 그 사이를 반으로 나누어서 ${answer}°예요.`,
  },
];

function point(x, y) {
  return { x, y };
}

function regularPolygon(sides, radius, startDeg) {
  return Array.from({ length: sides }, (_, index) => {
    const angle = ((startDeg + (360 / sides) * index) * Math.PI) / 180;
    return point(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
}

function toStage(p) {
  return point(p.x + 360, p.y + 260);
}

function fitToStage(points, padding = 54) {
  const minX = Math.min(...points.map((p) => p.x));
  const maxX = Math.max(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y));
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const scale = Math.min((720 - padding * 2) / width, (520 - padding * 2) / height);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  return points.map((p) => point(360 + (p.x - centerX) * scale, 260 + (p.y - centerY) * scale));
}

function angleBetween(a, b) {
  let diff = b - a;
  while (diff <= 0) diff += TAU;
  while (diff > TAU) diff -= TAU;
  return diff;
}

function lerpAngle(a, b, t) {
  return a + angleBetween(a, b) * t;
}

function polar(origin, angle, radius) {
  return point(origin.x + Math.cos(angle) * radius, origin.y + Math.sin(angle) * radius);
}

function eased(t) {
  return 1 - Math.pow(1 - t, 3);
}

function direction(angle) {
  return point(Math.cos(angle), Math.sin(angle));
}

function sideOfLine(p, origin, dir) {
  return (p.x - origin.x) * dir.y - (p.y - origin.y) * dir.x;
}

function lineIntersection(a, b, origin, dir) {
  const segment = point(b.x - a.x, b.y - a.y);
  const denominator = segment.x * dir.y - segment.y * dir.x;
  if (Math.abs(denominator) < 0.00001) return a;
  const t = ((origin.x - a.x) * dir.y - (origin.y - a.y) * dir.x) / denominator;
  return point(a.x + segment.x * t, a.y + segment.y * t);
}

function raySegmentIntersection(origin, dir, a, b) {
  const segment = point(b.x - a.x, b.y - a.y);
  const denominator = dir.x * segment.y - dir.y * segment.x;
  if (Math.abs(denominator) < 0.00001) return null;
  const ao = point(a.x - origin.x, a.y - origin.y);
  const rayT = (ao.x * segment.y - ao.y * segment.x) / denominator;
  const segmentT = (ao.x * dir.y - ao.y * dir.x) / denominator;
  if (rayT > 0.001 && segmentT >= -0.001 && segmentT <= 1.001) {
    return point(origin.x + dir.x * rayT, origin.y + dir.y * rayT);
  }
  return null;
}

function rayToPolygonEdge(origin, angle, points) {
  const dir = direction(angle);
  let best = null;
  let bestDistance = Infinity;
  points.forEach((current, index) => {
    const next = points[(index + 1) % points.length];
    const hit = raySegmentIntersection(origin, dir, current, next);
    if (!hit) return;
    const distance = Math.hypot(hit.x - origin.x, hit.y - origin.y);
    if (distance < bestDistance) {
      best = hit;
      bestDistance = distance;
    }
  });
  return best || polar(origin, angle, 260);
}

function polylinePath(points) {
  return points.map((p, index) => `${index === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
}

function clipPolygon(points, origin, dir, keepSign) {
  const result = [];
  points.forEach((current, index) => {
    const previous = points[(index - 1 + points.length) % points.length];
    const currentSide = sideOfLine(current, origin, dir) * keepSign;
    const previousSide = sideOfLine(previous, origin, dir) * keepSign;
    const currentInside = currentSide >= -0.001;
    const previousInside = previousSide >= -0.001;

    if (currentInside !== previousInside) {
      result.push(lineIntersection(previous, current, origin, dir));
    }
    if (currentInside) result.push(current);
  });
  return result;
}

function reflectPoint(p, origin, dir) {
  const px = p.x - origin.x;
  const py = p.y - origin.y;
  const projection = px * dir.x + py * dir.y;
  const foot = point(origin.x + projection * dir.x, origin.y + projection * dir.y);
  return point(2 * foot.x - p.x, 2 * foot.y - p.y);
}

function interpolatePoint(a, b, t) {
  return point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function pathFromPoints(points) {
  return points.map((p) => `${p.x},${p.y}`).join(" ");
}

function svgEl(tag, attrs = {}, text = "") {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  if (text) el.textContent = text;
  return el;
}

function arcPath(origin, radius, start, end) {
  const startPoint = polar(origin, start, radius);
  const endPoint = polar(origin, end, radius);
  const largeArc = angleBetween(start, end) > Math.PI ? 1 : 0;
  return `M ${startPoint.x} ${startPoint.y} A ${radius} ${radius} 0 ${largeArc} 1 ${endPoint.x} ${endPoint.y}`;
}

function candidateProblems() {
  const result = [];
  shapes.forEach((shape) => {
    foldTypes.forEach((foldType) => {
      const category = classifyProblem(shape, foldType);
      if (!belongsToPool(category, shape, foldType, currentPool)) return;
      const answer = shape.baseAngle / foldType.divisor;
      if (Number.isInteger(answer) || answer * 10 === Math.round(answer * 10)) {
        result.push({ shape, foldType, answer, category: poolLabel(currentPool) });
      }
    });
  });
  return result;
}

function poolLabel(pool) {
  if (pool === "basic") return "기본";
  if (pool === "regular") return "정다각형";
  if (pool === "quad") return "사각형";
  if (pool === "challenge") return "도전";
  return "기본";
}

function classifyProblem(shape, foldType) {
  if (foldType.id === "foldToThird") return "도전";
  if (shape.pool === "quad") return "사각형";
  if (shape.pool === "challenge") return "도전";
  if (shape.pool === "regular") return "정다각형";
  return "기본";
}

function isEqualDivision(foldType) {
  return foldType.id === "half" || foldType.id === "third";
}

function belongsToPool(category, shape, foldType, pool) {
  if (pool === "basic") {
    return shape.pool === "regular" && isEqualDivision(foldType) && shape.id !== "pentagon";
  }
  if (pool === "regular") {
    return shape.pool === "regular" && isEqualDivision(foldType);
  }
  if (pool === "quad") {
    return shape.pool === "quad" && isEqualDivision(foldType);
  }
  if (pool === "challenge") {
    return category === "도전" || foldType.id === "foldToThird";
  }
  return true;
}

function pickProblem() {
  const list = candidateProblems();
  const selected = list[Math.floor(Math.random() * list.length)];
  const points = fitToStage(selected.shape.points);
  const vertexIndex = chooseVertex(selected.shape);
  const vertex = points[vertexIndex];
  const prev = points[(vertexIndex - 1 + points.length) % points.length];
  const next = points[(vertexIndex + 1) % points.length];
  let start = Math.atan2(prev.y - vertex.y, prev.x - vertex.x);
  let end = Math.atan2(next.y - vertex.y, next.x - vertex.x);

  if (angleBetween(start, end) > Math.PI) {
    [start, end] = [end, start];
  }

  return {
    ...selected,
    points,
    vertex,
    start,
    end,
    foldAngles: buildFoldAngles(start, end, selected.foldType.divisor, selected.foldType.foldFractions),
    guideAngles: buildGuideAngles(start, end, selected.foldType.guideFractions),
    foldDirection: selected.foldType.foldDirection || "endToStart",
  };
}

function chooseVertex(shape) {
  if (shape.id === "rectangle") return 0;
  if (shape.id === "parallelogram") return 1;
  if (shape.id === "rhombus") return 1;
  return 0;
}

function buildFoldAngles(start, end, divisor, fractions = null) {
  const foldFractions =
    fractions ||
    Array.from({ length: divisor - 1 }, (_, index) => (index + 1) / divisor);
  return foldFractions.map((fraction) => lerpAngle(start, end, fraction));
}

function buildGuideAngles(start, end, fractions = []) {
  return fractions.map((fraction) => lerpAngle(start, end, fraction));
}

function sectorPolygon(points, origin, startAngle, endAngle) {
  const mid = polar(origin, lerpAngle(startAngle, endAngle, 0.5), 80);
  const startDir = direction(startAngle);
  const endDir = direction(endAngle);
  const startSign = Math.sign(sideOfLine(mid, origin, startDir)) || 1;
  const endSign = Math.sign(sideOfLine(mid, origin, endDir)) || 1;
  return clipPolygon(clipPolygon(points, origin, startDir, startSign), origin, endDir, endSign);
}

function foldStackPoint(p, sectorIndex, origin, foldAngles, sectorCount, progress) {
  let current = p;
  const phaseCount = Math.max(1, sectorCount - 1);
  const rawPhase = clamp01(progress) * phaseCount;
  const activePhase = Math.min(phaseCount - 1, Math.floor(rawPhase));
  const activeProgress = rawPhase - activePhase;

  for (let phase = 0; phase < phaseCount; phase += 1) {
    const creaseIndex = sectorCount - 2 - phase;
    if (sectorIndex <= creaseIndex) continue;

    let amount = 0;
    if (phase < activePhase) amount = 1;
    if (phase === activePhase) amount = eased(activeProgress);
    if (amount <= 0) continue;

    const target = reflectPoint(current, origin, direction(foldAngles[creaseIndex]));
    current = interpolatePoint(current, target, amount);
  }

  return current;
}

function foldStackPointFromStart(p, sectorIndex, origin, foldAngles, sectorCount, progress) {
  let current = p;
  const phaseCount = Math.max(1, sectorCount - 1);
  const rawPhase = clamp01(progress) * phaseCount;
  const activePhase = Math.min(phaseCount - 1, Math.floor(rawPhase));
  const activeProgress = rawPhase - activePhase;

  for (let phase = 0; phase < phaseCount; phase += 1) {
    const creaseIndex = phase;
    if (sectorIndex > creaseIndex) continue;

    let amount = 0;
    if (phase < activePhase) amount = 1;
    if (phase === activePhase) amount = eased(activeProgress);
    if (amount <= 0) continue;

    const target = reflectPoint(current, origin, direction(foldAngles[creaseIndex]));
    current = interpolatePoint(current, target, amount);
  }

  return current;
}

function isActiveStackSector(sectorIndex, sectorCount, progress) {
  if (progress <= 0 || progress >= 1) return false;
  const phaseCount = Math.max(1, sectorCount - 1);
  const activePhase = Math.min(phaseCount - 1, Math.floor(clamp01(progress) * phaseCount));
  const creaseIndex = sectorCount - 2 - activePhase;
  return sectorIndex > creaseIndex;
}

function isActiveStartStackSector(sectorIndex, sectorCount, progress) {
  if (progress <= 0 || progress >= 1) return false;
  const phaseCount = Math.max(1, sectorCount - 1);
  const activePhase = Math.min(phaseCount - 1, Math.floor(clamp01(progress) * phaseCount));
  const creaseIndex = activePhase;
  return sectorIndex <= creaseIndex;
}

function foldedPaperGeometry(problem, progress = 0) {
  const boundaries = [problem.start, ...problem.foldAngles, problem.end];
  const sectorCount = boundaries.length - 1;
  return boundaries.slice(0, -1).map((startAngle, index) => {
    const original = sectorPolygon(problem.points, problem.vertex, startAngle, boundaries[index + 1]);
    const fromStart = problem.foldDirection === "startToEnd";
    return {
      index,
      original,
      active: fromStart
        ? isActiveStartStackSector(index, sectorCount, progress)
        : isActiveStackSector(index, sectorCount, progress),
      folded: original.map((p) =>
        fromStart
          ? foldStackPointFromStart(p, index, problem.vertex, problem.foldAngles, sectorCount, progress)
          : foldStackPoint(p, index, problem.vertex, problem.foldAngles, sectorCount, progress),
      ),
    };
  });
}

function drawProblem(mode = "open", progress = mode === "folded" ? 1 : 0) {
  svg.classList.toggle("folding", mode === "folding");
  svg.classList.toggle("folded", mode === "folded");
  svg.innerHTML = "";

  const problem = currentProblem;
  const sectors = foldedPaperGeometry(problem, progress);

  if (progress === 0) {
    svg.appendChild(
      svgEl("polygon", {
        class: "paper-shape",
        points: pathFromPoints(problem.points),
      }),
    );
  } else {
    sectors.forEach((sector) => {
      if (sector.original.length >= 3) {
        svg.appendChild(
          svgEl("polygon", {
            class: "flap-shadow",
            points: pathFromPoints(sector.original),
          }),
        );
        svg.appendChild(
          svgEl("path", {
            class: "hidden-back-line",
            d: `${polylinePath(sector.original)} Z`,
          }),
        );
      }
    });
    sectors.forEach((sector) => {
      if (sector.folded.length >= 3) {
        svg.appendChild(
          svgEl("polygon", {
            class: sector.index === 0 ? "paper-shape" : `fold-flap${sector.active ? " active-flap" : ""}`,
            points: pathFromPoints(sector.folded),
          }),
        );
      }
    });
  }

  problem.guideAngles.forEach((angle) => {
    const endPoint = rayToPolygonEdge(problem.vertex, angle, problem.points);
    svg.appendChild(
      svgEl("line", {
        class: "guide-target-line",
        x1: problem.vertex.x,
        y1: problem.vertex.y,
        x2: endPoint.x,
        y2: endPoint.y,
      }),
    );
  });

  problem.foldAngles.forEach((angle, index) => {
    const endPoint = rayToPolygonEdge(problem.vertex, angle, problem.points);
    svg.appendChild(
      svgEl("line", {
        class: index === 0 ? "fold-line" : "guide-line",
        x1: problem.vertex.x,
        y1: problem.vertex.y,
        x2: endPoint.x,
        y2: endPoint.y,
      }),
    );
  });

  const arcStart = problem.start;
  const arcEnd = lerpAngle(problem.start, problem.end, 1 / problem.foldType.divisor);
  svg.appendChild(
    svgEl("path", {
      class: "angle-arc",
      d: arcPath(problem.vertex, 72, arcStart, arcEnd),
    }),
  );

  const qPos = polar(problem.vertex, lerpAngle(arcStart, arcEnd, 0.5), 110);
  svg.appendChild(
    svgEl(
      "text",
      {
        class: "question-mark",
        x: qPos.x,
        y: qPos.y,
        "text-anchor": "middle",
        "dominant-baseline": "central",
      },
      "★",
    ),
  );

  const basePos = polar(problem.vertex, lerpAngle(problem.start, problem.end, 0.5), 118);
  svg.appendChild(
    svgEl(
      "text",
      {
        class: "angle-label",
        x: basePos.x,
        y: basePos.y,
        "text-anchor": "middle",
        "dominant-baseline": "central",
      },
      `${problem.shape.baseAngle}°`,
    ),
  );

  svg.appendChild(
    svgEl(
      "text",
      {
        class: "shape-label",
        x: 360,
        y: 486,
        "text-anchor": "middle",
      },
      problem.shape.name,
    ),
  );

  if (mode === "folded") {
    svg.appendChild(
      svgEl(
        "text",
        {
          class: "small-label",
          x: 360,
          y: 36,
          "text-anchor": "middle",
        },
        "종이의 한쪽 면이 접은 선을 따라 넘어가요.",
      ),
    );
  }
}

function foldDuration() {
  return Math.min(3200, 900 + currentProblem.foldAngles.length * 430);
}

function animateFold() {
  const startTime = performance.now();
  const duration = foldDuration();

  function frame(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    drawProblem(progress >= 1 ? "folded" : "folding", progress);
    if (progress < 1) requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function makeChoices(answer) {
  const offsets = [-30, -20, -15, -10, 10, 15, 20, 30, 36, 45];
  const set = new Set([answer]);
  while (set.size < 4) {
    const offset = offsets[Math.floor(Math.random() * offsets.length)];
    const value = Math.max(5, Math.round(answer + offset));
    if (value !== answer && value <= 150) set.add(value);
  }
  return [...set].sort(() => Math.random() - 0.5);
}

function renderProblem() {
  solved = false;
  currentProblem = pickProblem();
  answerInput.value = "";
  answerInput.disabled = false;
  answerInput.readOnly = false;
  answerInput.removeAttribute("disabled");
  answerInput.removeAttribute("readonly");
  answerInput.classList.remove("correct", "wrong");
  shapeName.textContent = currentProblem.shape.name;
  difficulty.textContent = currentProblem.foldType.label;
  categoryName.textContent = `문항분류: ${currentProblem.category}`;
  questionText.textContent = "별표 각은 몇 도일까요?";
  stepText.textContent =
    currentProblem.foldType.id === "foldToThird"
      ? "노란 이등분선까지 변이 닿도록 접는 문제예요. 파란 접은 선이 만든 각을 살펴보세요."
      : `${currentProblem.foldType.label} 문제예요. 접은 선이 어떤 각을 만들었는지 살펴보세요.`;
  feedback.textContent = "접기 보기를 눌러 접히는 모습을 확인하세요.";
  drawProblem("open");
  window.scrollTo({ top: 0, behavior: "auto" });
}

function checkAnswer(value) {
  if (solved) return;
  if (!Number.isFinite(value)) {
    feedback.textContent = "각도를 숫자로 입력해 주세요.";
    answerInput.focus();
    return;
  }

  const answer = currentProblem.answer;
  const isCorrect = value === answer;
  solved = isCorrect;
  answerInput.classList.add(isCorrect ? "correct" : "wrong");
  answerInput.disabled = false;

  feedback.innerHTML = `<strong>${isCorrect ? "정답이에요." : "아쉬워요."}</strong> ${currentProblem.foldType.explain(
    currentProblem.shape.baseAngle,
    answer,
  )}`;
  if (!isCorrect) {
    answerInput.focus();
    answerInput.select();
  }
}

foldBtn.addEventListener("click", () => {
  animateFold();
  stepText.textContent = "종이의 여러 면이 접은 선을 따라 차례로 겹쳐져요.";
});

unfoldBtn.addEventListener("click", () => {
  drawProblem("open");
  stepText.textContent = "다시 펴면 접은 선이 남아요. 별표 각을 계산해 보세요.";
});

answerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const normalized = answerInput.value.replace(/[^0-9.]/g, "");
  checkAnswer(Number(normalized));
});

answerInput.addEventListener("input", () => {
  answerInput.classList.remove("correct", "wrong");
});

answerInput.addEventListener("click", () => {
  answerInput.disabled = false;
  answerInput.readOnly = false;
  answerInput.focus();
});

hintBtn.addEventListener("click", () => {
  if (currentProblem.foldType.id === "foldToThird") {
    feedback.innerHTML = `힌트: 노란 선은 <strong>${currentProblem.shape.baseAngle / 2}°</strong> 이등분선이에요. 변을 그 선까지 접으면 그 사이가 다시 반으로 나뉘어요.`;
    return;
  }

  const divisorText = currentProblem.foldType.divisor === 2 ? "2" : "3";
  feedback.innerHTML = `힌트: 전체 각은 <strong>${currentProblem.shape.baseAngle}°</strong>이고, 별표는 그 각을 <strong>${divisorText}개</strong>로 나눈 한 조각이에요.`;
});

nextBtn.addEventListener("click", renderProblem);

chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    chips.forEach((item) => item.classList.remove("active"));
    chip.classList.add("active");
    currentPool = chip.dataset.pool;
    renderProblem();
  });
});

renderProblem();
