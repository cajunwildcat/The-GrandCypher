let goodMods = ["Supplemental DMG", "Skill DMG Cap", "Skill DMG", "Stamina", "Enmity", "C.A. DMG", "C.A. DMG Cap", "Fire ATK", "Water ATK", "Earth ATK", "Wind ATK", "Light ATK", "Dark ATK", "DMG Cap", "Normal Attack DMG", "Supp. C.A. DMG", "Special C.A. DMG Cap", "Supp. Skill DMG", "N.A. DMG Amplify", "C.A. DMG Amplify"];
let flat = [];
let ringSource = pd => pd.slot_number == 4 ? "earring" : "ring";
let addFlat = (source, name, value) => {
    name = (name ?? "").trim();
    value = String(value ?? "").trim();
    let number = parseFloat(value.replace(/[+,]/g, "")) || 0;
    if (["ATK", "HP"].includes(name) && !value.includes("%") && number) flat.push([name, number, "flat", source]);
};
// ATK (Hit to DEF) counts as flat ATK: its bonus is "ATK,DEF penalty" (e.g. "900,10"), and the penalty is not imported.
Game.view.bonusListModel.attributes.bonus_list.forEach(b => {
    let hitToDef = b.name?.trim() == "ATK (Hit to DEF)";
    addFlat("emp", hitToDef ? "ATK" : b.name, hitToDef ? b.bonus[b.current_level].split(",")[0] : b.disp_total_param?.[b.current_level] ?? b.bonus?.[b.current_level]);
});
Game.view.npcaugmentData.param_data.forEach(pd => addFlat(ringSource(pd), pd.type.name, pd.param.disp_total_param));
document.querySelectorAll("#prt-extend-numbers-list .txt-bonus-name").forEach(n => addFlat("radiance", ...n.textContent.split(" +")));
document.querySelectorAll("#prt-domain-evoker-list .prt-bonus-detail").forEach(e => addFlat("domain", e.querySelector(".txt-bonus-name")?.textContent, e.querySelector(".txt-current-bonus")?.textContent));
navigator.clipboard.writeText(JSON.stringify([
    ["perp-ring", Game.view.npcaugmentData.constant_id == "10", "perp-ring"],
    ...Game.view.npcaugmentData.param_data.filter(pd => goodMods.includes(pd.type.name.trim())).map(pd => [pd.type.name.trim(),pd.param.total_param, ringSource(pd)]),
    ...([...document.querySelectorAll("#prt-extend-numbers-list .txt-bonus-name")].map(n => [...(n.textContent.split(" +").map(e=>e.trim().replaceAll("%",""))), "radiance"]).filter(n => goodMods.includes(n[0]))),
    ...[...document.querySelectorAll("#prt-domain-evoker-list .prt-bonus-detail")].map(e => [e.querySelector(".txt-bonus-name")?.textContent.trim(), e.querySelector(".txt-current-bonus")?.textContent.replace("%","").replace("+","").trim(), "domain"]),
    ...Game.view.bonusListModel.attributes.bonus_list.filter(b => b.name && goodMods.includes(b.name.trim())).map(b => [b.name.trim(), b.bonus[b.current_level], "emp"]),
    ...flat]));
alert("Copied EMPs to Clipboard.");