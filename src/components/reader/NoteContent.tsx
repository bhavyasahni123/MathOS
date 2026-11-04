import { CodeBlock } from "./CodeBlock";
import { EquationBlock } from "./EquationBlock";
const examples: Record<
  string,
  {
    heading: string;
    intro: string;
    explanation: string;
    code: string;
    headers: string[];
    rows: string[][];
  }
> = {
  mathematics: {
    heading: "A vector is more than an arrow.",
    intro:
      "A vector describes a quantity with multiple components. In a coordinate system, those components tell us how far to move along each axis. The same idea extends naturally to spaces with many dimensions.",
    explanation:
      "Vector addition combines corresponding components. If u = (2, 1) and v = (1, 2), their sum is (3, 3). The order does not matter: u + v = v + u.",
    code: "def add_vectors(u, v):\n    return [a + b for a, b in zip(u, v)]\n\nprint(add_vectors([2, 1], [1, 2]))",
    headers: ["Operation", "Input", "Result"],
    rows: [
      ["Addition", "(2, 1) + (1, 2)", "(3, 3)"],
      ["Scaling", "2 × (2, 1)", "(4, 2)"],
    ],
  },
  programming: {
    heading: "Describe the steps precisely.",
    intro:
      "An algorithm is a finite sequence of instructions for solving a problem. A useful first example is finding the total of a list: visit each value once and keep a running sum.",
    explanation:
      "The accumulator starts at zero. Each iteration adds one value. After every element has been visited, the accumulator holds the total. The time cost grows linearly with the number of values.",
    code: "def total(values):\n    result = 0\n    for value in values:\n        result = result + value\n    return result\n\nprint(total([2, 3, 5]))",
    headers: ["Iteration", "Value", "Running total"],
    rows: [
      ["1", "2", "2"],
      ["2", "3", "5"],
      ["3", "5", "10"],
    ],
  },
  electronics: {
    heading: "Relate potential, flow, and resistance.",
    intro:
      "In a simple ideal resistor circuit, voltage is the potential difference across the resistor, current is the flow of charge, and resistance determines how much current flows for a given voltage.",
    explanation:
      "Ohm’s law relates these three quantities. For a 6 V source across a 300 Ω resistor, the current is 0.02 A, or 20 mA. This model assumes an ohmic resistor operating within its normal limits.",
    code: "def current(voltage, resistance):\n    return voltage / resistance\n\nprint(current(6, 300))",
    headers: ["Quantity", "Symbol", "Example"],
    rows: [
      ["Voltage", "V", "6 V"],
      ["Resistance", "R", "300 Ω"],
      ["Current", "I", "20 mA"],
    ],
  },
  ai: {
    heading: "Learn by taking small steps.",
    intro:
      "Gradient descent adjusts a parameter in the direction that reduces a differentiable objective. The derivative tells us how the objective changes locally; a learning rate controls the size of each adjustment.",
    explanation:
      "For the simple objective L(w) = w², the derivative is 2w. Starting at w = 4 with a learning rate of 0.1, the first update gives 3.2. Repeating the process moves toward the minimum at zero.",
    code: "weight = 4\nlearning_rate = 0.1\n\nfor step in range(3):\n    gradient = 2 * weight\n    weight = weight - learning_rate * gradient\n    print(weight)",
    headers: ["Step", "Parameter w", "Loss w²"],
    rows: [
      ["0", "4", "16"],
      ["1", "3.2", "10.24"],
      ["2", "2.56", "6.5536"],
    ],
  },
};
export function NoteContent({
  subject,
  worked,
}: {
  subject: string;
  worked: boolean;
}) {
  const example = examples[subject];
  return (
    <>
      <h2 className="type-subheading" id="idea">
        {worked ? "From principle to practice." : example.heading}
      </h2>
      <p className="type-body">
        {worked
          ? "Work through this small example one step at a time. Predict the result before running the code, then compare your reasoning with the table below."
          : example.intro}
      </p>
      <p className="type-body">{example.explanation}</p>
      <EquationBlock
        caption={
          subject === "electronics"
            ? "01 / OHM’S LAW"
            : subject === "ai"
              ? "01 / PARAMETER UPDATE"
              : subject === "programming"
                ? "01 / RUNNING TOTAL"
                : "01 / COMPONENT-WISE ADDITION"
        }
      >
        <math
          display="block"
          aria-label={
            subject === "electronics"
              ? "Current equals voltage divided by resistance"
              : subject === "ai"
                ? "New weight equals weight minus learning rate times gradient"
                : subject === "programming"
                  ? "The sum of values from one to n"
                  : "u plus v equals the component-wise sum"
          }
        >
          {subject === "electronics" ? (
            <mrow>
              <mi>I</mi>
              <mo>=</mo>
              <mfrac>
                <mi>V</mi>
                <mi>R</mi>
              </mfrac>
            </mrow>
          ) : subject === "ai" ? (
            <mrow>
              <msub>
                <mi>w</mi>
                <mrow>
                  <mi>t</mi>
                  <mo>+</mo>
                  <mn>1</mn>
                </mrow>
              </msub>
              <mo>=</mo>
              <msub>
                <mi>w</mi>
                <mi>t</mi>
              </msub>
              <mo>−</mo>
              <mi>η</mi>
              <mo>∇</mo>
              <mi>L</mi>
              <mo>(</mo>
              <msub>
                <mi>w</mi>
                <mi>t</mi>
              </msub>
              <mo>)</mo>
            </mrow>
          ) : subject === "programming" ? (
            <mrow>
              <mi>S</mi>
              <mo>=</mo>
              <munderover>
                <mo>∑</mo>
                <mrow>
                  <mi>i</mi>
                  <mo>=</mo>
                  <mn>1</mn>
                </mrow>
                <mi>n</mi>
              </munderover>
              <msub>
                <mi>x</mi>
                <mi>i</mi>
              </msub>
            </mrow>
          ) : (
            <mrow>
              <mi>u</mi>
              <mo>+</mo>
              <mi>v</mi>
              <mo>=</mo>
              <mo>(</mo>
              <msub>
                <mi>u</mi>
                <mn>1</mn>
              </msub>
              <mo>+</mo>
              <msub>
                <mi>v</mi>
                <mn>1</mn>
              </msub>
              <mo>,</mo>
              <msub>
                <mi>u</mi>
                <mn>2</mn>
              </msub>
              <mo>+</mo>
              <msub>
                <mi>v</mi>
                <mn>2</mn>
              </msub>
              <mo>)</mo>
            </mrow>
          )}
        </math>
      </EquationBlock>
      <h2 className="type-subheading" id="code">
        Make the idea concrete.
      </h2>
      <p className="type-body">
        A few lines of Python make the relationship explicit. Trace each value
        through the example.
      </p>
      <CodeBlock code={example.code} />
      <div className="table-scroll">
        <table className="type-small">
          <caption className="type-label">EXAMPLE VALUES</caption>
          <thead>
            <tr>
              {example.headers.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {example.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {subject === "mathematics" && (
        <figure className="note-diagram">
          <svg viewBox="0 0 440 190" role="img" aria-labelledby="vector-title">
            <title id="vector-title">
              A vector from the origin to the point two, one
            </title>
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
              </marker>
            </defs>
            <path
              d="M60 155H390 M70 165V20"
              stroke="currentColor"
              fill="none"
              markerEnd="url(#arrow)"
            />
            <path
              d="M70 155L290 65"
              stroke="#719300"
              strokeWidth="4"
              markerEnd="url(#arrow)"
            />
            <path d="M290 65V155" stroke="currentColor" strokeDasharray="4 5" />
            <text x="300" y="58" fill="currentColor">
              u = (2, 1)
            </text>
            <text x="380" y="178" fill="currentColor">
              x
            </text>
            <text x="48" y="24" fill="currentColor">
              y
            </text>
          </svg>
          <figcaption className="type-label">
            02 / A VECTOR IN TWO DIMENSIONS
          </figcaption>
        </figure>
      )}
      <h2 className="type-subheading" id="takeaway">
        Check your understanding.
      </h2>
      <p className="type-body">
        Change one input in the example. Before calculating, explain how you
        expect the result to change and why. The ability to predict the outcome
        is a useful test of understanding.
      </p>
    </>
  );
}
