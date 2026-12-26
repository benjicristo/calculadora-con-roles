(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    } else {
        root.ScientificCalculatorEngine = factory();
    }
})(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    const FUNCTIONS = new Set([
        "sin",
        "cos",
        "tan",
        "asin",
        "acos",
        "atan",
        "log",
        "ln",
        "sqrt",
        "cbrt",
        "abs",
    ]);

    function factorial(value) {
        if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) {
            throw new Error("El factorial solo acepta enteros no negativos");
        }
        if (value > 170) {
            throw new Error("Factorial fuera de rango (máximo 170!)");
        }
        let result = 1;
        for (let i = 2; i <= value; i += 1) {
            result *= i;
        }
        return result;
    }

    function normalizeAngleToRad(val, angleMode) {
        return angleMode === "DEG" ? (val * Math.PI) / 180 : val;
    }

    function normalizeRadToAngle(val, angleMode) {
        return angleMode === "DEG" ? (val * 180) / Math.PI : val;
    }

    function cleanFloat(num) {
        if (!Number.isFinite(num)) {
            throw new Error("Resultado indefinido o infinito");
        }
        if (Math.abs(num) < 1e-12) {
            return 0;
        }
        return Number(num.toPrecision(12));
    }

    function formatResult(num) {
        const cleaned = cleanFloat(num);
        if (cleaned === 0) return "0";
        if (Math.abs(cleaned) >= 1e12 || Math.abs(cleaned) < 1e-7) {
            return cleaned.toExponential(8).replace(/\.?0+e/, "e");
        }
        return String(cleaned);
    }

    function applyFunction(name, args, angleMode) {
        if (args.length !== 1) {
            throw new Error(`La función ${name} requiere un argumento`);
        }
        const x = args[0];
        switch (name) {
            case "sin":
                return cleanFloat(Math.sin(normalizeAngleToRad(x, angleMode)));
            case "cos":
                return cleanFloat(Math.cos(normalizeAngleToRad(x, angleMode)));
            case "tan": {
                const rad = normalizeAngleToRad(x, angleMode);
                if (Math.abs(Math.cos(rad)) < 1e-12) {
                    throw new Error("Tangente indefinida en este ángulo");
                }
                return cleanFloat(Math.tan(rad));
            }
            case "asin":
                if (x < -1 || x > 1) {
                    throw new Error("asin requiere valores entre -1 y 1");
                }
                return cleanFloat(normalizeRadToAngle(Math.asin(x), angleMode));
            case "acos":
                if (x < -1 || x > 1) {
                    throw new Error("acos requiere valores entre -1 y 1");
                }
                return cleanFloat(normalizeRadToAngle(Math.acos(x), angleMode));
            case "atan":
                return cleanFloat(normalizeRadToAngle(Math.atan(x), angleMode));
            case "log":
                if (x <= 0) {
                    throw new Error("log requiere un número mayor que 0");
                }
                return cleanFloat(Math.log10(x));
            case "ln":
                if (x <= 0) {
                    throw new Error("ln requiere un número mayor que 0");
                }
                return cleanFloat(Math.log(x));
            case "sqrt":
                if (x < 0) {
                    throw new Error("Raíz cuadrada de número negativo no válida");
                }
                return cleanFloat(Math.sqrt(x));
            case "cbrt":
                return cleanFloat(Math.cbrt(x));
            case "abs":
                return cleanFloat(Math.abs(x));
            default:
                throw new Error(`Función no soportada: ${name}`);
        }
    }

    function tokenize(rawExpression) {
        const expr = rawExpression
            .replace(/×/g, "*")
            .replace(/÷/g, "/")
            .replace(/−/g, "-")
            .replace(/π/g, "pi")
            .replace(/\s+/g, "");

        if (!expr) {
            throw new Error("Ingresa una expresión válida");
        }

        const tokens = [];
        let i = 0;

        while (i < expr.length) {
            const ch = expr[i];

            if (/[0-9.]/.test(ch)) {
                let numStr = "";
                let dotCount = 0;
                while (i < expr.length && /[0-9.]/.test(expr[i])) {
                    if (expr[i] === ".") {
                        dotCount += 1;
                        if (dotCount > 1) {
                            throw new Error("Número decimal inválido");
                        }
                    }
                    numStr += expr[i];
                    i += 1;
                }
                const value = parseFloat(numStr);
                if (Number.isNaN(value)) {
                    throw new Error("Número inválido");
                }
                tokens.push({ type: "NUMBER", value });
                continue;
            }

            if (/[A-Za-z]/.test(ch)) {
                let word = "";
                while (i < expr.length && /[A-Za-z]/.test(expr[i])) {
                    word += expr[i];
                    i += 1;
                }
                const lower = word.toLowerCase();
                if (FUNCTIONS.has(lower)) {
                    tokens.push({ type: "FUNC", value: lower });
                } else if (lower === "pi" || lower === "e" || lower === "ans") {
                    tokens.push({ type: "CONST", value: lower });
                } else {
                    throw new Error(`Símbolo no reconocido: ${word}`);
                }
                continue;
            }

            if ("+-*/^".includes(ch)) {
                tokens.push({ type: "OP", value: ch });
                i += 1;
                continue;
            }

            if (ch === "!" || ch === "%") {
                tokens.push({ type: "POSTFIX", value: ch });
                i += 1;
                continue;
            }

            if (ch === "(") {
                tokens.push({ type: "LPAREN", value: "(" });
                i += 1;
                continue;
            }

            if (ch === ")") {
                tokens.push({ type: "RPAREN", value: ")" });
                i += 1;
                continue;
            }

            if (ch === ",") {
                tokens.push({ type: "COMMA", value: "," });
                i += 1;
                continue;
            }

            throw new Error(`Carácter no válido: ${ch}`);
        }

        // Inserta multiplicación implícita: 2π, 2(3+4), (2+3)(4+5), 5sin(30), 3!2
        const expanded = [];
        for (let idx = 0; idx < tokens.length; idx += 1) {
            const current = tokens[idx];
            if (idx > 0) {
                const prev = tokens[idx - 1];
                const prevCanMultiply =
                    prev.type === "NUMBER" ||
                    prev.type === "CONST" ||
                    prev.type === "RPAREN" ||
                    prev.type === "POSTFIX";
                const currCanMultiply =
                    current.type === "NUMBER" ||
                    current.type === "CONST" ||
                    current.type === "FUNC" ||
                    current.type === "LPAREN";
                if (prevCanMultiply && currCanMultiply) {
                    expanded.push({ type: "OP", value: "*" });
                }
            }
            expanded.push(current);
        }

        return expanded;
    }

    /**
     * Evalúa una expresión matemática de forma segura mediante parser recursivo descendente
     * (sin eval ni new Function).
     */
    function evaluateExpression(rawExpression, angleMode = "DEG", ansValue = 0) {
        const tokens = tokenize(rawExpression);
        let pos = 0;

        function peek() {
            return tokens[pos] || null;
        }

        function consume() {
            const tok = tokens[pos];
            pos += 1;
            return tok;
        }

        function parseExpression() {
            let left = parseTerm();
            while (peek() && peek().type === "OP" && (peek().value === "+" || peek().value === "-")) {
                const op = consume().value;
                const right = parseTerm();
                left = op === "+" ? left + right : left - right;
            }
            return left;
        }

        function parseTerm() {
            let left = parseUnary();
            while (peek() && peek().type === "OP" && (peek().value === "*" || peek().value === "/")) {
                const op = consume().value;
                const right = parseUnary();
                if (op === "/") {
                    if (right === 0) {
                        throw new Error("No se puede dividir por cero");
                    }
                    left /= right;
                } else {
                    left *= right;
                }
            }
            return left;
        }

        function parseUnary() {
            if (peek() && peek().type === "OP" && (peek().value === "+" || peek().value === "-")) {
                const op = consume().value;
                const operand = parseUnary();
                return op === "-" ? -operand : operand;
            }
            return parsePower();
        }

        function parsePower() {
            const base = parsePostfix();
            if (peek() && peek().type === "OP" && peek().value === "^") {
                consume();
                const exponent = parseUnary(); // asociativo por la derecha: 2^3^2 = 512
                const res = Math.pow(base, exponent);
                if (!Number.isFinite(res)) {
                    throw new Error("Potencia indefinida o fuera de rango");
                }
                return res;
            }
            return base;
        }

        function parsePostfix() {
            let val = parsePrimary();
            while (peek() && peek().type === "POSTFIX") {
                const sym = consume().value;
                if (sym === "!") {
                    val = factorial(val);
                } else if (sym === "%") {
                    val /= 100;
                }
            }
            return val;
        }

        function parsePrimary() {
            const tok = peek();
            if (!tok) {
                throw new Error("Expresión incompleta");
            }

            if (tok.type === "NUMBER") {
                consume();
                return tok.value;
            }

            if (tok.type === "CONST") {
                consume();
                if (tok.value === "pi") return Math.PI;
                if (tok.value === "e") return Math.E;
                if (tok.value === "ans") return Number(ansValue) || 0;
            }

            if (tok.type === "FUNC") {
                const funcName = consume().value;
                if (!peek() || peek().type !== "LPAREN") {
                    throw new Error(`Falta '(' después de ${funcName}`);
                }
                consume(); // '('
                const args = [];
                if (peek() && peek().type !== "RPAREN") {
                    args.push(parseExpression());
                    while (peek() && peek().type === "COMMA") {
                        consume();
                        args.push(parseExpression());
                    }
                }
                if (!peek() || peek().type !== "RPAREN") {
                    throw new Error(`Falta ')' para cerrar ${funcName}(`);
                }
                consume(); // ')'
                return applyFunction(funcName, args, angleMode);
            }

            if (tok.type === "LPAREN") {
                consume();
                const val = parseExpression();
                if (!peek() || peek().type !== "RPAREN") {
                    throw new Error("Paréntesis sin cerrar");
                }
                consume();
                return val;
            }

            throw new Error("Sintaxis inválida en la expresión");
        }

        const result = parseExpression();
        if (pos < tokens.length) {
            throw new Error("Sintaxis inválida al final de la expresión");
        }
        return cleanFloat(result);
    }

    function initDom() {
        if (typeof document === "undefined") return;
        const expressionEl = document.getElementById("sci-expression");
        const resultEl = document.getElementById("sci-result");
        const keypadEl = document.getElementById("sci-keypad");
        const angleIndicator = document.getElementById("sci-angle-indicator");
        const ansIndicator = document.getElementById("sci-ans-indicator");
        const historyEl = document.getElementById("sci-history");
        const clearHistoryBtn = document.getElementById("sci-clear-history");
        const angleButtons = document.querySelectorAll("[data-angle]");

        if (!expressionEl || !resultEl || !keypadEl) {
            return;
        }

        const state = {
            expression: "",
            lastResult: "0",
            ans: 0,
            angleMode: "DEG",
            justEvaluated: false,
            error: false,
            history: [],
        };

        function render() {
            expressionEl.textContent = state.expression || "0";
            resultEl.textContent = state.lastResult;
            resultEl.classList.toggle("is-error", state.error);
            if (angleIndicator) angleIndicator.textContent = state.angleMode;
            if (ansIndicator) ansIndicator.textContent = `Ans: ${formatResult(state.ans)}`;
        }

        function renderHistory() {
            if (!historyEl) return;
            historyEl.innerHTML = "";
            if (state.history.length === 0) {
                const empty = document.createElement("li");
                empty.className = "history-empty";
                empty.textContent = "Aún no hay operaciones registradas.";
                historyEl.appendChild(empty);
                return;
            }
            state.history.forEach((item) => {
                const li = document.createElement("li");
                li.className = "history-item";
                li.innerHTML = `<div class="history-expr"></div><div class="history-res"></div>`;
                li.querySelector(".history-expr").textContent = `${item.expr} (${item.mode})`;
                li.querySelector(".history-res").textContent = `= ${item.res}`;
                li.addEventListener("click", () => {
                    state.expression = item.res;
                    state.lastResult = item.res;
                    state.justEvaluated = false;
                    state.error = false;
                    render();
                });
                historyEl.appendChild(li);
            });
        }

        function insertText(text) {
            if (state.error) {
                state.expression = "";
                state.lastResult = "0";
                state.error = false;
            }
            const startsWithBinaryOp = /^[+×÷−^!%]/.test(text);
            if (state.justEvaluated) {
                state.expression = startsWithBinaryOp ? "Ans" + text : text;
                state.justEvaluated = false;
            } else {
                state.expression += text;
            }
            render();
        }

        function clearAll() {
            state.expression = "";
            state.lastResult = "0";
            state.justEvaluated = false;
            state.error = false;
            render();
        }

        function backspace() {
            if (state.error) {
                clearAll();
                return;
            }
            state.justEvaluated = false;
            const tokensToTrim = ["asin(", "acos(", "atan(", "sqrt(", "cbrt(", "sin(", "cos(", "tan(", "log(", "abs(", "Ans", "ln("];
            const match = tokensToTrim.find((t) => state.expression.endsWith(t));
            if (match) {
                state.expression = state.expression.slice(0, -match.length);
            } else {
                state.expression = state.expression.slice(0, -1);
            }
            render();
        }

        function toggleSign() {
            if (state.error) return;
            if (!state.expression) {
                state.expression = "−";
            } else if (state.expression.startsWith("−") || state.expression.startsWith("-")) {
                state.expression = state.expression.slice(1);
            } else {
                state.expression = `−(${state.expression})`;
            }
            state.justEvaluated = false;
            render();
        }

        function calculate() {
            const expr = state.expression.trim();
            if (!expr) return;
            try {
                const value = evaluateExpression(expr, state.angleMode, state.ans);
                const formatted = formatResult(value);
                state.ans = value;
                state.lastResult = formatted;
                state.error = false;
                state.justEvaluated = true;
                state.history.unshift({ expr, res: formatted, mode: state.angleMode });
                if (state.history.length > 25) state.history.pop();
                renderHistory();
                render();
            } catch (err) {
                state.lastResult = err.message || "Error de sintaxis";
                state.error = true;
                state.justEvaluated = false;
                render();
            }
        }

        angleButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                state.angleMode = btn.dataset.angle === "RAD" ? "RAD" : "DEG";
                angleButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
                render();
            });
        });

        keypadEl.addEventListener("click", (event) => {
            const btn = event.target.closest("button");
            if (!btn) return;
            if (btn.dataset.insert !== undefined) {
                insertText(btn.dataset.insert);
            } else if (btn.dataset.action === "clear") {
                clearAll();
            } else if (btn.dataset.action === "backspace") {
                backspace();
            } else if (btn.dataset.action === "negate") {
                toggleSign();
            } else if (btn.dataset.action === "equals") {
                calculate();
            }
        });

        if (clearHistoryBtn) {
            clearHistoryBtn.addEventListener("click", () => {
                state.history = [];
                renderHistory();
            });
        }

        document.addEventListener("keydown", (event) => {
            if (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA") {
                return;
            }
            const key = event.key;
            if (/^[0-9.()^!%,]$/.test(key)) {
                insertText(key);
            } else if (key === "+") {
                insertText("+");
            } else if (key === "-") {
                insertText("−");
            } else if (key === "*") {
                insertText("×");
            } else if (key === "/") {
                event.preventDefault();
                insertText("÷");
            } else if (key === "Enter" || key === "=") {
                event.preventDefault();
                calculate();
            } else if (key === "Backspace") {
                backspace();
            } else if (key === "Escape") {
                clearAll();
            }
        });

        render();
    }

    initDom();

    return {
        evaluateExpression,
        formatResult,
    };
});
