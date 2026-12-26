(() => {
    "use strict";

    const expressionEl = document.getElementById("basic-expression");
    const resultEl = document.getElementById("basic-result");
    const keypadEl = document.getElementById("basic-keypad");
    const historyEl = document.getElementById("basic-history");
    const clearHistoryBtn = document.getElementById("basic-clear-history");

    if (!expressionEl || !resultEl || !keypadEl) {
        return;
    }

    const OP_SYMBOLS = {
        "+": "+",
        "-": "−",
        "*": "×",
        "/": "÷",
    };

    const state = {
        current: "0",
        previous: null,
        operator: null,
        resetNext: false,
        error: false,
        history: [],
    };

    function formatNumber(num) {
        if (!Number.isFinite(num)) {
            throw new Error("Resultado indefinido");
        }
        if (Object.is(num, -0) || Math.abs(num) < 1e-12) {
            return "0";
        }
        const rounded = Number(num.toPrecision(12));
        if (Math.abs(rounded) >= 1e12 || (Math.abs(rounded) > 0 && Math.abs(rounded) < 1e-7)) {
            return rounded.toExponential(8).replace(/\.?0+e/, "e");
        }
        return String(rounded);
    }

    function compute(left, op, right) {
        switch (op) {
            case "+":
                return left + right;
            case "-":
                return left - right;
            case "*":
                return left * right;
            case "/":
                if (right === 0) {
                    throw new Error("No se puede dividir por cero");
                }
                return left / right;
            default:
                return right;
        }
    }

    function render() {
        resultEl.textContent = state.current;
        resultEl.classList.toggle("is-error", state.error);
        if (state.previous !== null && state.operator) {
            expressionEl.textContent = `${state.previous} ${OP_SYMBOLS[state.operator]}`;
        } else if (!expressionEl.dataset.sticky) {
            expressionEl.innerHTML = "&nbsp;";
        }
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
            li.querySelector(".history-expr").textContent = item.expr;
            li.querySelector(".history-res").textContent = `= ${item.res}`;
            li.addEventListener("click", () => {
                state.current = item.res;
                state.previous = null;
                state.operator = null;
                state.resetNext = true;
                state.error = false;
                delete expressionEl.dataset.sticky;
                render();
            });
            historyEl.appendChild(li);
        });
    }

    function pushHistory(expr, res) {
        state.history.unshift({ expr, res });
        if (state.history.length > 20) {
            state.history.pop();
        }
        renderHistory();
    }

    function showError(message) {
        state.current = message;
        state.previous = null;
        state.operator = null;
        state.resetNext = true;
        state.error = true;
        delete expressionEl.dataset.sticky;
        render();
    }

    function clearAll() {
        state.current = "0";
        state.previous = null;
        state.operator = null;
        state.resetNext = false;
        state.error = false;
        delete expressionEl.dataset.sticky;
        expressionEl.innerHTML = "&nbsp;";
        render();
    }

    function inputDigit(digit) {
        if (state.error || state.resetNext) {
            state.current = digit;
            state.resetNext = false;
            state.error = false;
            delete expressionEl.dataset.sticky;
        } else if (state.current === "0") {
            state.current = digit;
        } else if (state.current.length < 16) {
            state.current += digit;
        }
        render();
    }

    function inputDecimal() {
        if (state.error || state.resetNext) {
            state.current = "0.";
            state.resetNext = false;
            state.error = false;
            delete expressionEl.dataset.sticky;
        } else if (!state.current.includes(".")) {
            state.current += ".";
        }
        render();
    }

    function backspace() {
        if (state.error || state.resetNext) {
            clearAll();
            return;
        }
        if (state.current.length <= 1 || (state.current.length === 2 && state.current.startsWith("-"))) {
            state.current = "0";
        } else {
            state.current = state.current.slice(0, -1);
        }
        render();
    }

    function negate() {
        if (state.error) return;
        const val = parseFloat(state.current);
        if (Number.isNaN(val) || val === 0) return;
        state.current = formatNumber(-val);
        render();
    }

    function percent() {
        if (state.error) return;
        const val = parseFloat(state.current);
        if (Number.isNaN(val)) return;
        let result;
        if (state.previous !== null && (state.operator === "+" || state.operator === "-")) {
            result = (parseFloat(state.previous) * val) / 100;
        } else {
            result = val / 100;
        }
        try {
            state.current = formatNumber(result);
            render();
        } catch (err) {
            showError(err.message);
        }
    }

    function setOperator(op) {
        if (state.error) return;
        if (state.previous !== null && state.operator && !state.resetNext) {
            try {
                const value = compute(parseFloat(state.previous), state.operator, parseFloat(state.current));
                state.previous = formatNumber(value);
                state.current = state.previous;
            } catch (err) {
                showError(err.message);
                return;
            }
        } else {
            state.previous = state.current;
        }
        state.operator = op;
        state.resetNext = true;
        delete expressionEl.dataset.sticky;
        render();
    }

    function evaluate() {
        if (state.error || state.previous === null || !state.operator) return;
        const left = state.previous;
        const right = state.current;
        const op = state.operator;
        try {
            const value = compute(parseFloat(left), op, parseFloat(right));
            const formatted = formatNumber(value);
            const fullExpr = `${left} ${OP_SYMBOLS[op]} ${right}`;
            expressionEl.textContent = `${fullExpr} =`;
            expressionEl.dataset.sticky = "1";
            state.current = formatted;
            state.previous = null;
            state.operator = null;
            state.resetNext = true;
            pushHistory(fullExpr, formatted);
            render();
        } catch (err) {
            showError(err.message);
        }
    }

    keypadEl.addEventListener("click", (event) => {
        const btn = event.target.closest("button");
        if (!btn) return;
        if (btn.dataset.digit !== undefined) {
            inputDigit(btn.dataset.digit);
        } else if (btn.dataset.op) {
            setOperator(btn.dataset.op);
        } else {
            switch (btn.dataset.action) {
                case "clear":
                    clearAll();
                    break;
                case "backspace":
                    backspace();
                    break;
                case "decimal":
                    inputDecimal();
                    break;
                case "negate":
                    negate();
                    break;
                case "percent":
                    percent();
                    break;
                case "equals":
                    evaluate();
                    break;
                default:
                    break;
            }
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
        if (/^[0-9]$/.test(key)) {
            inputDigit(key);
        } else if (key === ".") {
            inputDecimal();
        } else if (["+", "-", "*", "/"].includes(key)) {
            event.preventDefault();
            setOperator(key);
        } else if (key === "%") {
            percent();
        } else if (key === "Enter" || key === "=") {
            event.preventDefault();
            evaluate();
        } else if (key === "Backspace") {
            backspace();
        } else if (key === "Escape") {
            clearAll();
        }
    });

    render();
})();
