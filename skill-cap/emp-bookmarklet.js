let goodMods = ["Supplemental DMG", "Skill DMG Cap", "Skill DMG", "Stamina", "Enmity", "C.A. DMG", "C.A. DMG Cap", "Fire ATK", "Water ATK", "Earth ATK", "Wind ATK", "Light ATK", "Dark ATK", "DMG Cap", "Normal Attack DMG", "Supp. C.A. DMG", "Special C.A. DMG Cap", "Supp. Skill DMG", "N.A. DMG Amplify", "C.A. DMG Amplify"];
navigator.clipboard.writeText(JSON.stringify([
    ["perp-ring", Game.view.npcaugmentData.constant_id == "10", "perp-ring"], 
    ...Game.view.npcaugmentData.param_data.filter(pd => goodMods.includes(pd.type.name.trim())).map(pd => [pd.type.name.trim(),pd.param.total_param, "ring"]), 
    ...([...document.querySelectorAll("#prt-extend-numbers-list .txt-bonus-name")].map(n => [...(n.textContent.split(" +").map(e=>e.trim().replaceAll("%",""))), "radiance"]).filter(n => goodMods.includes(n[0]))), 
    ...[...document.querySelectorAll("#prt-domain-evoker-list .prt-bonus-detail")].map(e => [e.querySelector(".txt-bonus-name")?.textContent.trim(), e.querySelector(".txt-current-bonus")?.textContent.replace("%","").replace("+","").trim(), "domain"]),
    ...Game.view.bonusListModel.attributes.bonus_list.filter(b => b.name && goodMods.includes(b.name.trim())).map(b => [b.name.trim(), b.bonus[b.current_level], "emp"])]));
alert("Copied EMPs to Clipboard.");