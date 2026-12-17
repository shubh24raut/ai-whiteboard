import type {
  InkEdge,
  InkItem,
  InkNode,
  InkScene,
  Tone,
} from "@/components/landing/ink";

const node = (
  id: string,
  shape: InkNode["shape"],
  tone: Tone,
  [x, y, w, h]: [number, number, number, number],
  label: string,
): InkNode => ({ id, shape, tone, x, y, w, h, label });
const edge = (from: string, to: string, label?: string): InkEdge => ({
  ...{ from, to, label },
});
const board = (items: InkItem[]): InkScene => ({
  ...{ width: 560, height: 400, items },
});

export type Example = {
  /** On the button that picks it. */
  name: string;
  prompt: string;
  scene: InkScene;
  doc: { title: string; goal: string; list: string[] };
};

export const EXAMPLES: Example[] = [
  {
    name: "A process",
    prompt: "How we handle refunds, step by step",
    scene: board([
      node("ask", "ellipse", "blue", [92, 88, 144, 66], "Refund asked"),
      edge("ask", "window"),
      node(
        "window",
        "diamond",
        "amber",
        [286, 88, 172, 122],
        "Within\n30 days?",
      ),
      edge("window", "card", "yes"),
      node("card", "box", "green", [478, 88, 128, 62], "Refund\nthe card"),
      edge("window", "credit", "no"),
      node("credit", "box", "red", [286, 250, 144, 62], "Offer store\ncredit"),
      edge("credit", "tell"),
      edge("card", "tell"),
      node("tell", "box", "blue", [478, 250, 128, 62], "Tell the\ncustomer"),
      edge("tell", "done"),
      node("done", "ellipse", "green", [478, 356, 104, 52], "Done"),
    ]),
    doc: {
      title: "Refund policy",
      goal: "Answer every refund request the day it arrives.",
      list: [
        "Check the order date",
        "Refund or offer credit",
        "Email the customer",
      ],
    },
  },
  {
    name: "A system",
    prompt: "A food delivery app with live tracking and payments",
    scene: board([
      node("customer", "box", "blue", [78, 128, 124, 60], "Customer\napp"),
      node("driver", "box", "blue", [78, 268, 124, 60], "Driver\napp"),
      edge("customer", "api"),
      edge("driver", "api"),
      node("api", "box", "amber", [226, 198, 84, 60], "API"),
      edge("api", "orders"),
      node("orders", "box", "green", [362, 78, 112, 54], "Orders"),
      edge("api", "pay"),
      node("pay", "box", "green", [362, 198, 112, 54], "Payments"),
      edge("api", "track"),
      node("track", "box", "green", [362, 318, 112, 54], "Tracking"),
      edge("orders", "db"),
      node("db", "ellipse", "amber", [496, 78, 108, 58], "Postgres"),
      edge("pay", "stripe"),
      node("stripe", "box", "red", [496, 198, 96, 54], "Stripe"),
      edge("track", "redis"),
      node("redis", "ellipse", "amber", [496, 318, 100, 58], "Redis"),
    ]),
    doc: {
      title: "Delivery app spec",
      goal: "Show customers where their food is, live.",
      list: [
        "Drivers send a position",
        "Redis holds the latest",
        "Stripe takes payment",
      ],
    },
  },
  {
    name: "Some code",
    prompt: "A rate limiter in TypeScript, with the code",
    scene: board([
      node("request", "ellipse", "blue", [84, 76, 124, 62], "Request"),
      edge("request", "count"),
      node(
        "count",
        "box",
        "blue",
        [262, 76, 140, 62],
        "Count the last\nminute",
      ),
      edge("count", "limit"),
      node(
        "limit",
        "diamond",
        "amber",
        [462, 76, 156, 112],
        "Under the\nlimit?",
      ),
      edge("limit", "next", "yes"),
      node("next", "box", "green", [462, 214, 124, 54], "Let it in"),
      edge("limit", "stop", "no"),
      node("stop", "box", "red", [240, 214, 140, 54], "Send a 429"),
      {
        ...{ x: 16, y: 280, w: 528, h: 92 },
        code: [
          "const used = await redis.zcard(key);",
          "if (used >= limit) return res.sendStatus(429);",
          "next();",
        ],
      },
    ]),
    doc: {
      title: "Rate limits",
      goal: "Keep one busy client from slowing everyone.",
      list: [
        "100 requests a minute",
        "Counted per API key",
        "429 when it's over",
      ],
    },
  },
];

/** Who does the work, and who takes over. */
export const MODELS_SCENE: InkScene = {
  width: 620,
  height: 330,
  items: [
    node("idea", "ellipse", "blue", [84, 160, 138, 74], "Your idea"),
    edge("idea", "glm", "draw it"),
    node("glm", "box", "blue", [340, 64, 156, 62], "GLM 5.3\ndraws"),
    edge("idea", "oss", "write it"),
    node("oss", "box", "green", [340, 254, 156, 62], "GPT-OSS\nwrites"),
    edge("glm", "oss", "busy?"),
    edge("glm", "board"),
    edge("oss", "board"),
    node("board", "ellipse", "amber", [540, 160, 132, 74], "Your board"),
  ],
};

/** What happens after the form beside it. */
export const nextScene = (first: string): InkScene => ({
  width: 480,
  height: 430,
  items: [
    node("in", "ellipse", "blue", [120, 48, 190, 72], first),
    edge("in", "idea"),
    node("idea", "box", "blue", [330, 138, 190, 66], "You describe\nan idea"),
    edge("idea", "draws"),
    node("draws", "box", "amber", [128, 250, 176, 66], "AI draws\nthe diagram"),
    edge("idea", "writes"),
    node("writes", "box", "amber", [366, 272, 168, 66], "AI writes\nthe doc"),
    edge("draws", "yours"),
    edge("writes", "yours"),
    node("yours", "ellipse", "green", [222, 384, 208, 74], "You make it yours"),
  ],
});
