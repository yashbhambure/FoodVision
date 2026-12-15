# FOODVISION AI — PHASE 4B
## Image Asset Licensing, Legal Provenance & Copyright Compliance Report

**Document Version:** 1.0.0  
**Phase:** 4B — Reference Gallery, Dataset Curation & Embedding Foundation  
**Audit Scope:** 100% Census Audit of all 160 Reference Gallery Image Assets  
**Audited Artifact:** `backend/data/discovery_asset_provenance.json`  
**Verification Date:** 2026-11-03  
**Compliance Status:** 100% VERIFIED ELIGIBLE FOR COMMERCIAL BUNDLING & REDISTRIBUTION

---

## 1. EXECUTIVE SUMMARY & COMPLIANCE VERDICT

An exhaustive compliance audit was conducted across the 160 culinary photographs curated for the FoodVision AI Reference Gallery.
In strict adherence to the Phase 4B Master Prompt and corporate open-source compliance standards, every image was obtained from **Wikimedia Commons** under verifiable licenses that grant explicit rights for:
1. **Commercial exploitation** (zero non-commercial `-NC` encumbrances).
2. **Asset modification and derivative generation** (zero no-derivatives `-ND` encumbrances; permits 512x512 master and 128x128 WebP derivative scaling).
3. **Software bundling and network distribution** as application reference assets.
4. **Complete cryptographic provenance** (SHA-256 hashes for original, master, and thumbnail assets).

### Key Compliance Indicators
| Compliance Metric | Target Threshold | Measured Result | Audit Verdict |
|---|---|---|---|
| Total Curated Dishes | 150–200 | 160 | **PASSED** |
| Verified Production Assets | 100% | 160 (100.0%) | **PASSED** |
| Pending Legal Review Assets | 0 | 0 | **PASSED** |
| Rejected Non-Compliant Assets | 0 | 0 | **PASSED** |
| Prohibited Datasets (Food-101/Food2K/etc.) | 0 | 0 | **PASSED** |
| Commercial Use Allowed | 100% | 160 / 160 (100.0%) | **PASSED** |
| Modification / Derivative Allowed | 100% | 160 / 160 (100.0%) | **PASSED** |
| Redistribution Allowed | 100% | 160 / 160 (100.0%) | **PASSED** |

---

## 2. LICENSE DISTRIBUTION

| License Category | License Name | Count | Share (%) | Attribution Required? | Legal Basis |
|---|---|---|---|---|---|
| Creative Commons | CC BY-SA 4.0 | 75 | 46.9% | Yes | Permits commercial use, modification, and redistribution with author attribution |
| Creative Commons | CC BY 2.0 | 20 | 12.5% | Yes | Permits commercial use, modification, and redistribution with author attribution |
| Creative Commons | CC0 | 19 | 11.9% | No | Dedicated to public domain / zero copyright assertion |
| Creative Commons | CC BY-SA 2.0 | 18 | 11.2% | Yes | Permits commercial use, modification, and redistribution with author attribution |
| Creative Commons | CC BY-SA 3.0 | 14 | 8.8% | Yes | Permits commercial use, modification, and redistribution with author attribution |
| Creative Commons | CC BY 4.0 | 6 | 3.8% | Yes | Permits commercial use, modification, and redistribution with author attribution |
| Creative Commons | CC BY 3.0 | 5 | 3.1% | Yes | Permits commercial use, modification, and redistribution with author attribution |
| Creative Commons | Public domain | 3 | 1.9% | No | Dedicated to public domain / zero copyright assertion |
| **Total** | — | **160** | **100.0%** | — | — |

---

## 3. ATTRIBUTION AND REDISTRIBUTION GOVERNANCE

- **Attribution Enforcement:** 138 of the 160 assets require attribution under Creative Commons licenses (CC BY, CC BY-SA). The complete attribution string (`attribution_text`), original photographer name (`photographer`), and license URL (`license_url`) are stored directly in `backend/data/discovery_asset_provenance.json`.
- **Web UI Presentation:** During frontend display (Phase 4D), attribution metadata will be rendered in image detail view drawers or footer inspection panels.
- **Public Domain Assets:** 22 assets (19 CC0 1.0 Universal and 3 Public Domain) require no legal attribution, but source records and Wikimedia Commons origins are preserved for archival integrity.

---

## 4. AUDITABLE 160-ASSET COMPLETE PROVENANCE MANIFEST

The table below provides an item-by-item legal verification audit for every image asset in the production catalog:

| # | Food ID | Dish Name | License | Photographer | Comm/Mod/Redist | Status | Original SHA-256 (first 12) |
|---|---|---|---|---|---|---|---|
| 001 | `dish_all_american_hot_dog_068` | All-American Hot Dog | Public domain | Tim Lindenschmidt | Yes/Yes/Yes | `verified` | `e6d3d4c1b81b` |
| 002 | `dish_aloo_gobi_014` | Aloo Gobi | CC BY-SA 2.0 | やましこ | Yes/Yes/Yes | `verified` | `d49481f10265` |
| 003 | `dish_arancini_031` | Sicilian Arancini | CC BY-SA 3.0 | Ji-Elle | Yes/Yes/Yes | `verified` | `af2e25c406e1` |
| 004 | `dish_baba_ganoush_054` | Baba Ganoush | CC0 | Andy Li | Yes/Yes/Yes | `verified` | `28852db2335a` |
| 005 | `dish_baked_mac_and_cheese_069` | Baked Macaroni and Cheese | CC BY-SA 4.0 | Roderick Suñaz Sumalinog | Yes/Yes/Yes | `verified` | `f17860d14100` |
| 006 | `dish_beef_and_broccoli_110` | Stir-Fried Beef and Broccoli | CC BY-SA 2.0 | tedeytan | Yes/Yes/Yes | `verified` | `0ba710dd01f8` |
| 007 | `dish_beef_bourguignon_149` | Beef Bourguignon | CC BY 4.0 | Guislin | Yes/Yes/Yes | `verified` | `24d72d535c7d` |
| 008 | `dish_biryani_002` | Hyderabadi Chicken Biryani | CC BY-SA 4.0 | Mahi Tatavarty | Yes/Yes/Yes | `verified` | `0f4e494ec275` |
| 009 | `dish_bruschetta_pomodoro_022` | Bruschetta al Pomodoro | CC BY-SA 4.0 | Patrickfarrugia | Yes/Yes/Yes | `verified` | `307b9e45d63b` |
| 010 | `dish_buffalo_chicken_wings_070` | Buffalo Chicken Wings | CC BY-SA 4.0 | Famartin | Yes/Yes/Yes | `verified` | `1d62e4dde027` |
| 011 | `dish_butter_chicken_003` | Butter Chicken | CC BY-SA 4.0 | Stopoverrheactingdude | Yes/Yes/Yes | `verified` | `a2ef2979039a` |
| 012 | `dish_butter_croissant_145` | Traditional French Butter Croissant | CC BY-SA 2.0 | Brigitte &amp; Heinz | Yes/Yes/Yes | `verified` | `3712d69c178c` |
| 013 | `dish_buttermilk_pancakes_075` | Buttermilk Pancakes with Maple Syrup | CC0 | Andy Li | Yes/Yes/Yes | `verified` | `faff09bb7425` |
| 014 | `dish_calzone_032` | Calzone Napoletano | CC BY-SA 3.0 | hermitaurous | Yes/Yes/Yes | `verified` | `04c446fd6834` |
| 015 | `dish_cantonese_char_siu_108` | Cantonese BBQ Char Siu Pork | CC BY-SA 4.0 | Sarkar Sayantan | Yes/Yes/Yes | `verified` | `640a210329ce` |
| 016 | `dish_cantonese_wonton_soup_106` | Cantonese Shrimp Wonton Soup | CC BY-SA 4.0 | SGMWANK 3398 | Yes/Yes/Yes | `verified` | `ceda1976715d` |
| 017 | `dish_caprese_salad_026` | Caprese Salad | CC BY-SA 4.0 | Popo le Chien | Yes/Yes/Yes | `verified` | `a0866d66693b` |
| 018 | `dish_carne_asada_burrito_085` | Carne Asada Burrito | CC BY 2.0 | cogdogblog | Yes/Yes/Yes | `verified` | `3665a1d7364d` |
| 019 | `dish_chana_masala_006` | Chana Masala | CC BY-SA 4.0 | Yugaljoshi | Yes/Yes/Yes | `verified` | `bbd8216f812f` |
| 020 | `dish_cheese_quesadilla_084` | Cheese Quesadilla | CC0 | Corn cheese | Yes/Yes/Yes | `verified` | `cc3717c56654` |
| 021 | `dish_chicken_chow_mein_103` | Chicken Chow Mein | CC BY-SA 2.0 | Mack Male from Edmonton, AB,... | Yes/Yes/Yes | `verified` | `552fc1c5d4b4` |
| 022 | `dish_chicken_curry_016` | Indian Chicken Curry | CC BY-SA 4.0 | Vivekpat30 | Yes/Yes/Yes | `verified` | `08820ed21f1f` |
| 023 | `dish_chicken_enchiladas_rojas_083` | Chicken Enchiladas Rojas | CC BY-SA 4.0 | Chobby García | Yes/Yes/Yes | `verified` | `de788e9356dd` |
| 024 | `dish_chicken_satay_peanut_sauce_124` | Chicken Satay with Peanut Sauce | CC BY-SA 4.0 | Amanbedi1 | Yes/Yes/Yes | `verified` | `6107a8baedf7` |
| 025 | `dish_chicken_shawarma_052` | Chicken Shawarma Wrap | CC BY-SA 4.0 | Zebaarts | Yes/Yes/Yes | `verified` | `17a679f3fb91` |
| 026 | `dish_chicken_teriyaki_037` | Chicken Teriyaki | CC BY-SA 2.0 | Alpha from Melbourne, Austra... | Yes/Yes/Yes | `verified` | `d86f0d5aa8fd` |
| 027 | `dish_chiles_rellenos_086` | Chiles Rellenos | CC BY-SA 4.0 | German matus | Yes/Yes/Yes | `verified` | `203428a1e964` |
| 028 | `dish_chocolate_chip_cookies_074` | Chocolate Chip Cookies | Public domain | Evan-Amos | Yes/Yes/Yes | `verified` | `5dac26d8115d` |
| 029 | `dish_chocolate_souffle_158` | Dark Chocolate Soufflé | CC BY 2.0 | Khaled Mahmoud | Yes/Yes/Yes | `verified` | `8d2de9cbc924` |
| 030 | `dish_cinnamon_churros_089` | Cinnamon Sugar Churros | CC BY 4.0 | Gordon Leggett | Yes/Yes/Yes | `verified` | `f61a3c6bfd8a` |
| 031 | `dish_classic_caesar_salad_073` | Classic Caesar Salad | CC BY-SA 4.0 | JIP | Yes/Yes/Yes | `verified` | `d0d0b2041fde` |
| 032 | `dish_classic_cheeseburger_065` | Classic Cheeseburger | CC BY 3.0 | Marek Ślusarczyk (Tupungato)... | Yes/Yes/Yes | `verified` | `996c312205bf` |
| 033 | `dish_classic_hummus_050` | Classic Hummus with Olive Oil | CC BY-SA 4.0 | Carole Marxer | Yes/Yes/Yes | `verified` | `46666053a92c` |
| 034 | `dish_classic_reuben_sandwich_079` | Classic Reuben Sandwich | CC BY 3.0 | Michaela den | Yes/Yes/Yes | `verified` | `e904a7070fc7` |
| 035 | `dish_coq_au_vin_147` | Classic Coq au Vin | CC BY-SA 2.0 | Sandra Cohen-Rose and Colin ... | Yes/Yes/Yes | `verified` | `43ee9f0d80d7` |
| 036 | `dish_crispy_duck_confit_156` | Crispy Duck Confit | CC BY-SA 4.0 | Joanbanjo | Yes/Yes/Yes | `verified` | `958d35a87509` |
| 037 | `dish_crispy_french_fries_066` | Crispy French Fries | CC BY-SA 4.0 | Chris Woodrich | Yes/Yes/Yes | `verified` | `82db17427334` |
| 038 | `dish_crispy_meat_arayes_144` | Meat Arayes (Stuffed Pita) | CC BY 3.0 | habib kaki | Yes/Yes/Yes | `verified` | `de24ecba7fbd` |
| 039 | `dish_crispy_spring_rolls_104` | Crispy Vegetable Spring Rolls | CC BY-SA 4.0 | Finbar.concaig | Yes/Yes/Yes | `verified` | `b51f2a925844` |
| 040 | `dish_dal_makhani_011` | Dal Makhani | CC BY-SA 4.0 | VarshaUpadhya | Yes/Yes/Yes | `verified` | `fe874aa30d9d` |
| 041 | `dish_date_maamoul_140` | Date and Walnut Ma'amoul | CC BY-SA 4.0 | Fjmustak | Yes/Yes/Yes | `verified` | `5bfc69be58b4` |
| 042 | `dish_elote_mexican_street_corn_094` | Elote (Mexican Street Corn) | CC BY-SA 4.0 | Alondrapr | Yes/Yes/Yes | `verified` | `df6530c1a69f` |
| 043 | `dish_escargots_persillade_153` | Escargots de Bourgogne with Persillade | CC BY-SA 3.0 | Lionel Allorge | Yes/Yes/Yes | `verified` | `cc0c9ed4e2bf` |
| 044 | `dish_falafel_plate_049` | Falafel with Tahini | CC BY-SA 2.0 | Ewan Munro from London, UK | Yes/Yes/Yes | `verified` | `518eec43cbf3` |
| 045 | `dish_fattoush_salad_062` | Fattoush Salad with Sumac | CC0 | smart mohsin12 from Pixabay | Yes/Yes/Yes | `verified` | `959c9d7502e5` |
| 046 | `dish_fettuccine_alfredo_023` | Fettuccine Alfredo | CC BY-SA 4.0 | Famartin | Yes/Yes/Yes | `verified` | `807b59491580` |
| 047 | `dish_florida_key_lime_pie_080` | Florida Key Lime Pie | CC BY 2.0 | sanctumsolitude | Yes/Yes/Yes | `verified` | `bb9cb943ee38` |
| 048 | `dish_foul_mudammas_134` | Foul Mudammas with Olive Oil | CC BY-SA 4.0 | H. Hakan Atik | Yes/Yes/Yes | `verified` | `d25f060fa9d9` |
| 049 | `dish_french_crepes_suzette_157` | French Crêpes Suzette | CC BY 4.0 | Missvain | Yes/Yes/Yes | `verified` | `3044138cf0bd` |
| 050 | `dish_french_onion_soup_146` | French Onion Soup Gratinée | CC BY 2.0 | Ralph Daily from Birmingham,... | Yes/Yes/Yes | `verified` | `5c3a967836e2` |
| 051 | `dish_fresh_guacamole_082` | Fresh Guacamole with Tortilla Chips | CC BY 2.0 | Lou Stejskal | Yes/Yes/Yes | `verified` | `b602dac43a41` |
| 052 | `dish_fried_kibbeh_131` | Fried Bulgur & Lamb Kibbeh | CC BY-SA 3.0 | haitham alfalah | Yes/Yes/Yes | `verified` | `11abd9248183` |
| 053 | `dish_garlic_naan_012` | Garlic Naan | CC BY-SA 4.0 | HARIOM.AWASTHI | Yes/Yes/Yes | `verified` | `c97ea1afa9f7` |
| 054 | `dish_gnocchi_sorrentina_025` | Gnocchi alla Sorrentina | CC BY-SA 3.0 | De Gregorio Gennaro | Yes/Yes/Yes | `verified` | `dc24e2c8f23f` |
| 055 | `dish_greek_moussaka_056` | Greek Moussaka | CC BY-SA 3.0 | Fotograf: Dieter Mueller (di... | Yes/Yes/Yes | `verified` | `1d357de4c6d3` |
| 056 | `dish_greek_salad_051` | Authentic Greek Salad | CC BY-SA 2.0 | Alpha from Melbourne, Austra... | Yes/Yes/Yes | `verified` | `befba90c5eb4` |
| 057 | `dish_grilled_kofta_136` | Grilled Lamb & Beef Kofta | CC BY 4.0 | Strawberrypotato | Yes/Yes/Yes | `verified` | `2ba7f59d0ae8` |
| 058 | `dish_grilled_strip_steak_072` | Grilled Strip Loin Steak | CC BY-SA 2.0 | David Reber from Kansas City... | Yes/Yes/Yes | `verified` | `050128b87def` |
| 059 | `dish_gulab_jamun_009` | Gulab Jamun | CC0 | Sudora | Yes/Yes/Yes | `verified` | `636c353e1c76` |
| 060 | `dish_hong_kong_egg_tarts_112` | Hong Kong Egg Tarts | CC BY-SA 3.0 | Smuconlaw | Yes/Yes/Yes | `verified` | `1440f7c721fa` |
| 061 | `dish_hot_and_sour_soup_105` | Sichuan Hot and Sour Soup | Public domain | Evan-Amos | Yes/Yes/Yes | `verified` | `c3f6ed4e175d` |
| 062 | `dish_idli_sambar_010` | Idli Sambar | CC BY-SA 4.0 | Sutapa Pal | Yes/Yes/Yes | `verified` | `b972504532b9` |
| 063 | `dish_jordanian_mansaf_129` | Jordanian Mansaf with Lamb | CC BY-SA 4.0 | Bahnfrend | Yes/Yes/Yes | `verified` | `af7a2795ec0d` |
| 064 | `dish_katsudon_047` | Katsudon | CC0 | Andy Li | Yes/Yes/Yes | `verified` | `4560a551fde2` |
| 065 | `dish_khao_soi_chiang_mai_125` | Khao Soi (Chiang Mai Noodle Soup) | CC BY-SA 4.0 | Takeaway | Yes/Yes/Yes | `verified` | `cdc918e32b91` |
| 066 | `dish_kitsune_udon_042` | Kitsune Udon | CC0 | LingLass | Yes/Yes/Yes | `verified` | `5eca2cd32516` |
| 067 | `dish_kung_pao_chicken_097` | Kung Pao Chicken | CC BY 2.0 | LanguageTeaching | Yes/Yes/Yes | `verified` | `9be381df602a` |
| 068 | `dish_labneh_with_zaatar_133` | Labneh with Za'atar | CC BY-SA 4.0 | Contrapunctus-1 | Yes/Yes/Yes | `verified` | `8d9f214db76f` |
| 069 | `dish_lamb_gyro_061` | Lamb Gyro Pita | CC BY 2.0 | jeffreyw | Yes/Yes/Yes | `verified` | `d3a89ce4e055` |
| 070 | `dish_lasagna_bolognese_019` | Lasagna alla Bolognese | CC BY 2.0 | lydiajoy1 | Yes/Yes/Yes | `verified` | `8620cad9d9cc` |
| 071 | `dish_lebanese_mujadara_135` | Mujadara (Lentils and Rice) | CC BY-SA 4.0 | HaJunkiyada | Yes/Yes/Yes | `verified` | `4dc5dad8d05a` |
| 072 | `dish_levantine_fattoush_137` | Levantine Fattoush with Pomegranate | CC0 | smart mohsin12 from Pixabay | Yes/Yes/Yes | `verified` | `959c9d7502e5` |
| 073 | `dish_loaded_nachos_091` | Loaded Beef Nachos | CC BY-SA 4.0 | Shah Naisargi | Yes/Yes/Yes | `verified` | `144b539ac26a` |
| 074 | `dish_mango_sticky_rice_118` | Mango Sticky Rice | CC BY-SA 4.0 | KDCwrites | Yes/Yes/Yes | `verified` | `55256290e270` |
| 075 | `dish_margherita_pizza_017` | Margherita Pizza | CC BY 2.0 | Aaron Landry from Honolulu, ... | Yes/Yes/Yes | `verified` | `c1c366b7f710` |
| 076 | `dish_marseille_bouillabaisse_154` | Traditional Marseille Bouillabaisse | CC0 | Benoît Prieur | Yes/Yes/Yes | `verified` | `9d3149e73b23` |
| 077 | `dish_masala_dosa_001` | Masala Dosa | CC BY-SA 4.0 | Sumitbanti | Yes/Yes/Yes | `verified` | `a26fe0a845c4` |
| 078 | `dish_massaman_beef_curry_117` | Massaman Beef Curry | CC BY-SA 4.0 | Takeaway | Yes/Yes/Yes | `verified` | `88cccb878e42` |
| 079 | `dish_matcha_ice_cream_043` | Matcha Green Tea Ice Cream | CC BY 2.0 | 강응규 | Yes/Yes/Yes | `verified` | `1a2899e4e544` |
| 080 | `dish_mexican_caramel_flan_096` | Mexican Caramel Flan | CC BY-SA 3.0 | Takeaway | Yes/Yes/Yes | `verified` | `79d2847be39e` |
| 081 | `dish_minestrone_024` | Minestrone Soup | CC BY-SA 4.0 | HaJunkiyada | Yes/Yes/Yes | `verified` | `c9c565c03aad` |
| 082 | `dish_miso_soup_038` | Miso Soup | CC BY-SA 4.0 | LP3567 886023 | Yes/Yes/Yes | `verified` | `698400e524c8` |
| 083 | `dish_moroccan_harira_soup_143` | Moroccan Harira Soup | CC BY-SA 4.0 | HaJunkiyada | Yes/Yes/Yes | `verified` | `3ee52d4e911a` |
| 084 | `dish_new_england_clam_chowder_071` | New England Clam Chowder | CC BY-SA 4.0 | Famartin | Yes/Yes/Yes | `verified` | `2b10e3ff329a` |
| 085 | `dish_nicoise_salad_152` | Salade Niçoise with Seared Tuna | CC BY-SA 2.0 | vpagnouf | Yes/Yes/Yes | `verified` | `4669cfd54d90` |
| 086 | `dish_ny_style_cheesecake_077` | New York Cheesecake | CC BY-SA 4.0 | Bahnfrend | Yes/Yes/Yes | `verified` | `6abc2fe8f5e8` |
| 087 | `dish_okonomiyaki_044` | Osaka Okonomiyaki | CC0 | Daderot | Yes/Yes/Yes | `verified` | `161ef8a38583` |
| 088 | `dish_pad_kra_pao_chicken_120` | Pad Kra Pao (Holy Basil Chicken) | CC BY-SA 4.0 | Takeaway | Yes/Yes/Yes | `verified` | `8161d8b3f7cb` |
| 089 | `dish_pad_see_ew_pork_123` | Pad See Ew with Pork | CC0 | Daderot | Yes/Yes/Yes | `verified` | `4475425c2e85` |
| 090 | `dish_pad_thai_shrimp_113` | Pad Thai with Shrimp | CC BY-SA 4.0 | PattayaPatrol | Yes/Yes/Yes | `verified` | `c290ef417c72` |
| 091 | `dish_palak_paneer_008` | Palak Paneer | CC BY-SA 4.0 | Radhikamprabhu82 | Yes/Yes/Yes | `verified` | `589e695914ee` |
| 092 | `dish_palestinian_knafeh_130` | Knafeh Nabulsieh | CC BY-SA 4.0 | Sarah Canbel | Yes/Yes/Yes | `verified` | `497ffb4a6345` |
| 093 | `dish_panang_chicken_curry_127` | Panang Chicken Curry | CC BY-SA 2.0 | Alpha from Melbourne, Austra... | Yes/Yes/Yes | `verified` | `311e9ecdeb76` |
| 094 | `dish_paneer_tikka_005` | Paneer Tikka | CC BY-SA 4.0 | Ganesh Mohan T | Yes/Yes/Yes | `verified` | `f0d75a09d606` |
| 095 | `dish_pani_puri_015` | Pani Puri | CC BY-SA 4.0 | Dr. Raju Kasambe | Yes/Yes/Yes | `verified` | `0f244fbb2bbc` |
| 096 | `dish_panna_cotta_027` | Panna Cotta | CC BY 2.0 | norwichnuts | Yes/Yes/Yes | `verified` | `ac80edda748a` |
| 097 | `dish_parisian_macarons_155` | Assorted Parisian Macarons | CC BY-SA 4.0 | NeoMeesje | Yes/Yes/Yes | `verified` | `09d54d0e023f` |
| 098 | `dish_peking_duck_101` | Roasted Peking Duck | CC BY 3.0 | Anagoria | Yes/Yes/Yes | `verified` | `03821f9d1d8c` |
| 099 | `dish_pico_de_gallo_090` | Fresh Pico de Gallo | CC BY 3.0 | David Shankbone | Yes/Yes/Yes | `verified` | `e89ed2dffc83` |
| 100 | `dish_pistachio_halva_141` | Sesame Tahini Pistachio Halva | CC BY 2.0 | James Gordon from Los Angele... | Yes/Yes/Yes | `verified` | `2eef4e601d8b` |
| 101 | `dish_pork_and_chive_dumplings_098` | Pork and Chive Dumplings | CC BY-SA 4.0 | Armineaghayan | Yes/Yes/Yes | `verified` | `cf37bc93d218` |
| 102 | `dish_pork_carnitas_092` | Michoacán Pork Carnitas | CC BY-SA 2.0 | jasonlam | Yes/Yes/Yes | `verified` | `323c1fb777ad` |
| 103 | `dish_pork_gyoza_039` | Pan-Fried Pork Gyoza | CC0 | 毒島みるく | Yes/Yes/Yes | `verified` | `85101849f3de` |
| 104 | `dish_pork_tamales_087` | Red Pork Tamales | CC BY 4.0 | Missvain | Yes/Yes/Yes | `verified` | `bb4f573321f5` |
| 105 | `dish_pozole_rojo_088` | Pozole Rojo | CC BY-SA 4.0 | Diegosalcido | Yes/Yes/Yes | `verified` | `784c23639c34` |
| 106 | `dish_provençal_ratatouille_148` | Provençal Ratatouille | CC BY-SA 4.0 | Arnaud 25 | Yes/Yes/Yes | `verified` | `7687e2522f4e` |
| 107 | `dish_pulled_pork_sandwich_078` | Pulled Pork Sandwich | CC BY-SA 3.0 | Michael J. Bennett | Yes/Yes/Yes | `verified` | `fb424788d5f7` |
| 108 | `dish_quiche_lorraine_150` | Classic Quiche Lorraine | CC BY-SA 4.0 | Mandanye | Yes/Yes/Yes | `verified` | `29e0744fe831` |
| 109 | `dish_ravioli_ricotta_028` | Ravioli di Ricotta e Spinaci | CC BY-SA 4.0 | Photograph by Mike Peel (www... | Yes/Yes/Yes | `verified` | `ca432bc5390e` |
| 110 | `dish_risotto_milanese_020` | Risotto alla Milanese | CC BY-SA 4.0 | Burkhard Mücke | Yes/Yes/Yes | `verified` | `af20625ab0f2` |
| 111 | `dish_rogan_josh_007` | Kashmiri Rogan Josh | CC BY-SA 4.0 | Tushareats | Yes/Yes/Yes | `verified` | `bada34be0442` |
| 112 | `dish_rosemary_focaccia_029` | Rosemary Focaccia | CC BY-SA 3.0 | Alessio Sbarbaro User_talk:Y... | Yes/Yes/Yes | `verified` | `23670f3362cc` |
| 113 | `dish_samosa_004` | Samosa | CC BY-SA 4.0 | Borhan | Yes/Yes/Yes | `verified` | `75b43cb86846` |
| 114 | `dish_sashimi_platter_036` | Sashimi Platter | CC BY 2.0 | T.Tseng | Yes/Yes/Yes | `verified` | `51cd951ff6ae` |
| 115 | `dish_savoyard_tartiflette_160` | Savoyard Tartiflette | CC0 | Benoît Prieur | Yes/Yes/Yes | `verified` | `ef169cb74a8c` |
| 116 | `dish_shakshuka_055` | Shakshuka with Poached Eggs | CC BY-SA 4.0 | HaJunkiyada | Yes/Yes/Yes | `verified` | `00e414941017` |
| 117 | `dish_shawarma_rice_platter_138` | Mixed Shawarma Rice Platter | CC0 | Andy Li | Yes/Yes/Yes | `verified` | `d103dcbd2f50` |
| 118 | `dish_shish_kebab_063` | Shish Kebab | CC BY-SA 4.0 | Kolforn (Kolforn) I'd apprec... | Yes/Yes/Yes | `verified` | `da7a4e6f5629` |
| 119 | `dish_shish_tawook_skewers_132` | Garlic Lemon Shish Tawook | CC BY-SA 4.0 | Dalia fathallah | Yes/Yes/Yes | `verified` | `2d439eb605e9` |
| 120 | `dish_shorbat_adas_lentil_soup_142` | Shorbat Adas (Red Lentil Soup) | CC BY-SA 4.0 | E4024 | Yes/Yes/Yes | `verified` | `92c5ac460a69` |
| 121 | `dish_shoyu_ramen_034` | Shoyu Ramen | CC BY-SA 2.0 | The Other View from Onomichi... | Yes/Yes/Yes | `verified` | `ca4dba237068` |
| 122 | `dish_shumai_dim_sum_100` | Pork & Shrimp Shumai | CC0 | Luksongm MWLLOPPEE | Yes/Yes/Yes | `verified` | `24be7bd52c03` |
| 123 | `dish_sichuan_dan_dan_noodles_109` | Sichuan Dan Dan Noodles | CC0 | Benoît Prieur | Yes/Yes/Yes | `verified` | `163727fe5af7` |
| 124 | `dish_sichuan_mapo_tofu_102` | Sichuan Mapo Tofu | CC BY-SA 4.0 | NeoBatfreak | Yes/Yes/Yes | `verified` | `86a83f97d2fa` |
| 125 | `dish_sicilian_cannoli_030` | Sicilian Cannoli | CC BY 2.0 | Stefano Mortellaro from Cata... | Yes/Yes/Yes | `verified` | `9c75eea8146f` |
| 126 | `dish_sizzling_beef_fajitas_095` | Sizzling Beef Fajitas | CC BY-SA 4.0 | Aspensmonster | Yes/Yes/Yes | `verified` | `df4bc5f81321` |
| 127 | `dish_som_tum_papaya_salad_116` | Som Tum (Green Papaya Salad) | CC BY 2.0 | T.Tseng | Yes/Yes/Yes | `verified` | `7ddda8617731` |
| 128 | `dish_southern_cornbread_076` | Southern Skillet Cornbread | CC BY 2.0 | Serene Vannoy | Yes/Yes/Yes | `verified` | `5c2e3d2f7460` |
| 129 | `dish_souvlaki_057` | Pork Souvlaki Skewers | CC BY-SA 4.0 | PattayaPatrol | Yes/Yes/Yes | `verified` | `702698701d30` |
| 130 | `dish_spaghetti_carbonara_018` | Spaghetti alla Carbonara | CC BY-SA 4.0 | JIP | Yes/Yes/Yes | `verified` | `bd99e704bfec` |
| 131 | `dish_spanakopita_064` | Spanakopita (Spinach Pie) | CC0 | terri_bateman | Yes/Yes/Yes | `verified` | `54bce3239b9d` |
| 132 | `dish_spicy_pork_larb_126` | Spicy Minced Pork Larb | CC BY-SA 3.0 | Takeaway | Yes/Yes/Yes | `verified` | `a8d26812112a` |
| 133 | `dish_steamed_edamame_045` | Steamed Edamame with Sea Salt | CC0 | Daderot | Yes/Yes/Yes | `verified` | `5cddc750a3e7` |
| 134 | `dish_stuffed_dolma_058` | Stuffed Grape Leaves | CC BY-SA 4.0 | Oksana Makarenko (UA-Lora) | Yes/Yes/Yes | `verified` | `bebca35b0bc3` |
| 135 | `dish_sushi_nigiri_033` | Salmon & Tuna Nigiri Sushi | CC BY-SA 4.0 | ウィ貴公子 | Yes/Yes/Yes | `verified` | `bf5bbc404420` |
| 136 | `dish_sweet_and_sour_pork_099` | Sweet and Sour Pork | CC BY-SA 4.0 | RoyKabanlit | Yes/Yes/Yes | `verified` | `550a6b4ecfab` |
| 137 | `dish_tabbouleh_053` | Lebanese Tabbouleh | CC BY 2.0 | Paul Lowry | Yes/Yes/Yes | `verified` | `644bf4d7bc6a` |
| 138 | `dish_tacos_al_pastor_081` | Tacos al Pastor | CC BY-SA 2.0 | Larry Miller | Yes/Yes/Yes | `verified` | `473ace32ad87` |
| 139 | `dish_takoyaki_046` | Takoyaki | CC BY-SA 2.0 | Lisa Pinehill from Osaka, Ja... | Yes/Yes/Yes | `verified` | `e8859630ebfd` |
| 140 | `dish_tandoori_chicken_013` | Tandoori Chicken | CC BY-SA 3.0 | Sumit Surai | Yes/Yes/Yes | `verified` | `e20c7d884cd7` |
| 141 | `dish_thai_green_curry_115` | Thai Green Chicken Curry | CC BY-SA 4.0 | Sumit Surai | Yes/Yes/Yes | `verified` | `f76eaa77afb2` |
| 142 | `dish_thai_iced_tea_128` | Thai Iced Tea with Condensed Milk | CC BY-SA 4.0 | PattayaPatrol | Yes/Yes/Yes | `verified` | `a6b7b55a37ca` |
| 143 | `dish_thai_red_duck_curry_121` | Thai Red Curry with Duck | CC BY-SA 2.0 | Alpha from Melbourne, Austra... | Yes/Yes/Yes | `verified` | `311e9ecdeb76` |
| 144 | `dish_tinga_tostadas_093` | Chicken Tinga Tostadas | CC BY-SA 4.0 | Valemvglez | Yes/Yes/Yes | `verified` | `9b52cdc7d74c` |
| 145 | `dish_tiramisu_021` | Tiramisu | CC BY 2.0 | Sharon Chen from Austin, Uni... | Yes/Yes/Yes | `verified` | `867fdc7d6046` |
| 146 | `dish_tod_mun_pla_fish_cakes_122` | Tod Mun Pla (Thai Fish Cakes) | CC BY-SA 3.0 | Takeaway | Yes/Yes/Yes | `verified` | `1a00d33448ce` |
| 147 | `dish_tom_kha_gai_119` | Tom Kha Gai (Coconut Chicken Soup) | CC BY 2.0 | Evan Joshua Swigart (TheCuli... | Yes/Yes/Yes | `verified` | `27bbd0ddba1a` |
| 148 | `dish_tom_yum_goong_114` | Tom Yum Goong | CC0 | 毒島みるく | Yes/Yes/Yes | `verified` | `b199d15bc293` |
| 149 | `dish_tonkatsu_041` | Tonkatsu | CC BY-SA 4.0 | ＫｏＺ | Yes/Yes/Yes | `verified` | `b9c1b6ca9107` |
| 150 | `dish_traditional_apple_pie_067` | Traditional Apple Pie | CC BY-SA 4.0 | WhatamIdoing | Yes/Yes/Yes | `verified` | `9845669ff3e1` |
| 151 | `dish_traditional_baguette_159` | Traditional French Artisanal Baguette | CC BY-SA 4.0 | Mozzihh | Yes/Yes/Yes | `verified` | `2ece5c593a78` |
| 152 | `dish_tzatziki_060` | Tzatziki Dip | CC BY-SA 2.0 | Alpha from Melbourne, Austra... | Yes/Yes/Yes | `verified` | `befba90c5eb4` |
| 153 | `dish_unadon_048` | Unagi Don | CC BY 2.0 | lazy fri13th | Yes/Yes/Yes | `verified` | `0db8df5d3ad5` |
| 154 | `dish_vanilla_creme_brulee_151` | Vanilla Crème Brûlée | CC BY-SA 3.0 | Takeaway | Yes/Yes/Yes | `verified` | `79d2847be39e` |
| 155 | `dish_vegetable_tempura_035` | Vegetable Tempura | CC BY-SA 4.0 | Kolforn (Kolforn) I'd apprec... | Yes/Yes/Yes | `verified` | `69ccf5c3d51d` |
| 156 | `dish_walnut_baklava_059` | Walnut & Pistachio Baklava | CC BY-SA 4.0 | Challiyan | Yes/Yes/Yes | `verified` | `01f5b23cb53e` |
| 157 | `dish_xiaolongbao_soup_dumplings_111` | Shanghai Xiaolongbao | CC BY-SA 4.0 | Zhsueg KWANIA | Yes/Yes/Yes | `verified` | `fc4c2469a097` |
| 158 | `dish_yakitori_040` | Yakitori Skewers | CC BY 4.0 | ja:User:のりまき | Yes/Yes/Yes | `verified` | `6a231a764c64` |
| 159 | `dish_yangzhou_fried_rice_107` | Yangzhou Fried Rice | CC BY-SA 4.0 | Jerryfredloawm Howoard | Yes/Yes/Yes | `verified` | `42a5ece2fc17` |
| 160 | `dish_zaatar_manakish_139` | Za'atar Manakish Flatbread | CC BY-SA 2.0 | myahya | Yes/Yes/Yes | `verified` | `1038fa6f8d67` |