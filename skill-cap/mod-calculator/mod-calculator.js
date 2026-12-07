function decimalParts(value) {
    const [significand, exponent = "0"] = value.toString().split("e");
    const [whole, fraction = ""] = significand.split(".");
    return { integer: BigInt(whole + fraction), scale: fraction.length - Number(exponent) };
}

function addDecimals(a, b) {
    const scale = Math.max(a.scale, b.scale);
    return {
        integer: a.integer * 10n ** BigInt(scale - a.scale) + b.integer * 10n ** BigInt(scale - b.scale),
        scale
    };
}

function applyCalculatorBoost(values, boost, flat = 0) {
    if (values.some(value => !Number.isFinite(value))) return NaN;
    const sum = values.map(decimalParts).reduce(addDecimals, decimalParts(0));
    const multiplier = addDecimals(decimalParts(100), decimalParts(boost));
    const boosted = {
        integer: sum.integer * multiplier.integer,
        scale: sum.scale + multiplier.scale + 2
    };
    const result = addDecimals(boosted, decimalParts(flat));
    return Number(`${result.integer}e${-result.scale}`);
}

function setupModCalculator() {
    const calculator = document.querySelector("#mod-calculator");
    const select = document.querySelector("#calc-mod-select");
    const genericButton = document.querySelector("#calc-generic-set");
    const coefficients = {
        "Small Normal": 85,
        "Normal Medium": 65,
        "Normal Big": 56.4,
        "Normal Big II": 53.7,
        "Normal Ancestral": 50.4,
        "Omega Medium": 60.4,
        "Omega Big": 56.4,
        "Odious Small": 79.1,
        "Odious Big": 53
    };
    const totals = { generic: null, stamina: null, enmity: null };
    const element = id => document.querySelector(`#calc-${id}`);
    const number = id => {
        const input = element(id);
        const value = input.valueAsNumber;
        const valid = id === "boost" ? !input.validity.badInput : input.validity.valid;
        return valid && Number.isFinite(value) ? value : null;
    };

    function mainWindow() {
        try {
            if (window.opener && !window.opener.closed &&
                typeof window.opener.getCalculatorMods === "function" &&
                typeof window.opener.setCalculatorGridMod === "function") return window.opener;
        } catch (error) {
            console.error("Could not access the main window.", error);
        }
        return null;
    }

    select.appendChild(document.createElement("option"));
    const opener = mainWindow();
    (opener ? opener.getCalculatorMods() : []).forEach(mod => {
        const option = document.createElement("option");
        option.value = mod;
        option.textContent = mod;
        select.appendChild(option);
    });
    $(select).chosen({ width: "175px" });

    function update() {
        const boost = number("boost");
        const flat = number("flat");
        const currentHP = number("current-hp");
        const maxHP = number("max-hp");
        const validHP = currentHP !== null && maxHP !== null && maxHP > 0 && currentHP <= maxHP;
        const hpPercent = validHP ? currentHP / maxHP * 100 : null;
        element("hp-percent").textContent = hpPercent === null ? "—" : hpPercent;

        const rawValues = element("values").value.trim();
        const values = rawValues ? rawValues.split(/\s+/).map(value => Number(value)) : [];
        const validValues = values.every(Number.isFinite);
        totals.generic = boost !== null && flat !== null && validValues
            ? applyCalculatorBoost(values, boost, flat) : null;
        element("generic-error").textContent = !validValues ? "Enter only numeric values separated by whitespace."
            : boost === null || flat === null ? "Enter valid boost and flat values." : "";

        const level = number("stamina-level");
        const staminaCopies = number("stamina-copies");
        const coefficient = coefficients[element("stamina-type").value];
        totals.stamina = null;
        if (boost !== null && hpPercent !== null && hpPercent >= 25 && level !== null &&
            staminaCopies !== null && coefficient !== undefined) {
            let divisor;
            if (level === 25) divisor = coefficient - 18.7;
            else if (level > 20) divisor = Math.trunc((coefficient - (17 + 0.34 * (level - 20))) * 10) / 10;
            else if (level > 15) divisor = coefficient - (15 + 0.4 * (level - 15));
            else if (level > 10 && element("stamina-type").value.includes("Small")) divisor = coefficient - (10 + 2 * (level - 10));
            else divisor = coefficient - level;
            totals.stamina = applyCalculatorBoost([(Math.pow(hpPercent / divisor, 2.9) + 2.1) * staminaCopies], boost);
        }
        element("stamina-error").textContent = boost === null ? "Enter a valid boost."
            : hpPercent === null ? "Enter HP between 0 and max HP, with max HP greater than zero."
            : hpPercent < 25 ? "Stamina requires at least 25% HP."
            : level === null || staminaCopies === null ? "Enter a skill level from 1 to 25 and a nonnegative whole number of copies." : "";

        const modifier = number("enmity-modifier");
        const enmityCopies = number("enmity-copies");
        totals.enmity = boost !== null && validHP && modifier !== null && enmityCopies !== null
            ? applyCalculatorBoost([modifier * ((1 + 2 * (1 - currentHP / maxHP)) * (1 - currentHP / maxHP)) * enmityCopies], boost) : null;
        element("enmity-error").textContent = boost === null ? "Enter a valid boost."
            : !validHP ? "Enter HP between 0 and max HP, with max HP greater than zero."
            : modifier === null || enmityCopies === null ? "Enter a modifier and a nonnegative whole number of copies." : "";

        for (const kind of Object.keys(totals)) {
            if (totals[kind] !== null && !Number.isFinite(totals[kind])) {
                totals[kind] = null;
                element(`${kind}-error`).textContent = "The result is too large to calculate.";
            }
            element(`${kind}-total`).textContent = totals[kind] === null ? "—" : totals[kind];
        }
        const connected = !!mainWindow();
        element("window-error").textContent = connected ? "" : "The main window is unavailable. Reopen the calculator from the main page.";
        genericButton.disabled = !connected || totals.generic === null || !select.value;
        calculator.querySelectorAll("[data-calc-set]").forEach(button => {
            button.disabled = !connected || totals[button.dataset.calcSet] === null;
        });
    }

    function setGrid(mod, value) {
        const opener = mainWindow();
        if (!opener) {
            update();
            return;
        }
        try {
            opener.setCalculatorGridMod(mod, value);
            element("window-error").textContent = "";
        } catch (error) {
            console.error("Could not set the Grid value.", error);
            element("window-error").textContent = `Could not set the Grid value: ${error.message}`;
        }
    }

    calculator.querySelectorAll("[data-calc-boost]").forEach(button => {
        button.onclick = () => {
            element("boost").value = button.dataset.calcBoost;
            update();
        };
    });
    calculator.querySelectorAll("[data-calc-hp]").forEach(button => {
        button.onclick = () => {
            element("max-hp").value = 10000;
            element("current-hp").value = button.dataset.calcHp;
            update();
        };
    });
    calculator.addEventListener("input", update);
    calculator.addEventListener("change", update);
    window.addEventListener("focus", update);
    $(select).on("change", update);
    genericButton.onclick = () => setGrid(select.value, totals.generic);
    calculator.querySelectorAll("[data-calc-set]").forEach(button => {
        button.onclick = () => setGrid(button.dataset.mod, totals[button.dataset.calcSet]);
    });
    update();
}

setupModCalculator();
