type LikelyMistype = {
  trade_name: string
  // What the register says, and what it likely meant where that can be told
  mistype: string
}

// The register names the ingredients in one order and their strengths in another
const swapped = (trade_name: string, giving: string): LikelyMistype => ({
  trade_name,
  mistype: `strengths in another order than ingredients, giving ${giving}`,
})

const mistyped = (trade_name: string, mistype: string): LikelyMistype => ({ trade_name, mistype })

/*
  Medications whose strength or form is likely mistyped on the register of their country, by registration
  number. These are not imported, as any strength a brand is registered in is one that can be chosen.

  Found by comparing each strength to those of other brands and of SNOMED's clinical drugs, and to
  the trade name. What was meant is a guess, so none are corrected. Remove one once its register is.
*/
export const LIKELY_MISTYPES: Record<'ZA' | 'ZW', Record<string, LikelyMistype>> = {
  ZA: {
    // Grams, milligrams and micrograms for one another
    '41/2.11/0255': mistyped('TENYL 25 ug/h', 'fentanyl 4.8 g per patch, likely mg'),
    '41/2.11/0256': mistyped('TENYL 50 ug/h', 'fentanyl 9.6 g per patch, likely mg'),
    '41/2.11/0257': mistyped('TENYL 75 ug/h', 'fentanyl 14.4 g per patch, likely mg'),
    '41/2.11/0258': mistyped('TENYL 100 ug/h', 'fentanyl 19.2 g per patch, likely mg'),
    '29/2.7/0476': mistyped('PHARMA-Q MORPHINE 15 mg INJECTION', 'morphine 15 g per mL, likely mg'),
    '54/21.5.1/0111.109': mistyped('SEREFLO 50/100 DPI', 'fluticasone 100 mg per blister, likely ug'),
    '54/21.5.1/0112.110': mistyped('SEREFLO 50/250 DPI', 'fluticasone 250 mg per blister, likely ug'),
    '55/21.12/0760': mistyped('ACEGYNE', 'misoprostol 200 mg per tablet, likely ug'),
    '55/21.12/0761.760': mistyped('ACEMIFE', 'misoprostol 200 mg per tablet, likely ug'),
    '56/15.4/1205': mistyped('LATANOPROST/TIMOLOL EYE DROPS', 'latanoprost 50 mg per mL, likely ug'),
    '56/15.4/1206.1205': mistyped('VISTROLET', 'latanoprost 50 mg per mL, likely ug'),
    '56/15.4/0782': mistyped('OPITURAN', 'travoprost 40 mg per mL, likely ug'),
    'Z/15.1/202': mistyped('CILOXAN EYE DROPS', 'ciprofloxacin 3 g per mL, likely mg'),
    'F/13.4.1/18': mistyped('DIPROSONE OINTMENT', 'betamethasone dipropionate 0.64 g per g, likely mg'),
    'T/30.2/740': mistyped('INTRAGAM 2 ml', 'immunoglobulin 160 g per mL, likely mg'),
    'T/30.2/741': mistyped('INTRAGAM 5 ml', 'immunoglobulin 160 g per mL, likely mg'),
    '35/28/0389': mistyped('OMNIPAQUE 300 mg I/ml 500 ml (POLYPROPYLENE BOTTLE)', 'iodine 300 g per mL, likely mg'),
    '52/20.1.1/0785': mistyped('NECTRAM 1 g', 'ceftriaxone 1 mg per vial, likely g'),
    '43/11.10/0086': mistyped('SALOFALK 1,5 g', 'mesalazine 1.5 mg per sachet, likely g'),
    '53/20.1.1/0246': mistyped('UROSEPTIC 3 g', 'fosfomycin 3 mg per sachet, likely g'),
    '56/20.1.1/0646': mistyped('UTIMYCIN', 'fosfomycin 3 mg per sachet, likely g'),
    '57/20.1.1/0118': mistyped('SUNFOZ', 'fosfomycin 3 mg per sachet, likely g'),
    '34/20.1.2/0224': mistyped('ADCO AMOCLAV 625', 'clavulanic acid 0.125 mg per tablet, likely 125 mg'),

    // A decimal place or a digit out
    '57/2.5/0210': mistyped('EIZUREX 300', 'oxcarbazepine 3000 mg per tablet, likely 300 mg'),
    '42/21.12/0430': mistyped('CALOXA 50 mg', 'bicalutamide 5 mg per tablet, likely 50 mg'),
    '42/21.12/0431': mistyped('ACCORD-BICALUTAMIDE', 'bicalutamide 5 mg per tablet, likely 50 mg'),
    '54/15.4/0388': mistyped('LOBIMOPT', 'bimatoprost 3 mg per mL, likely 0.3 mg'),
    '54/15.4/0389.388': mistyped('TIMPROMAT', 'bimatoprost 3 mg per mL, likely 0.3 mg'),
    '54/15.4/0390.388': mistyped('TIMATEAR', 'bimatoprost 3 mg per mL, likely 0.3 mg'),
    '44/15.4/1052': mistyped('GLAUOPT CO', 'timolol 25 mg per mL, likely 5 mg'),
    'W/21.8.2/98': mistyped('FEMODENE ED', 'gestodene 0.75 mg per tablet, likely 0.075 mg'),
    'W/18.8/11': mistyped('MINULETTE', 'gestodene 0.75 mg per tablet, likely 0.075 mg'),
    '42/2.6.5/0314': mistyped('SCHIZOROL 0,5', 'risperidone 0.05 mg per tablet, likely 0.5 mg'),
    '46/2.6.5/0362': mistyped('ZOXADON ODT 0,5 mg', 'risperidone 0.05 mg per tablet, likely 0.5 mg'),
    '42/7.1.3/0352': mistyped('TRANDOPRESS 0,5 mg', 'trandolapril 20 mg per capsule, likely 0.5 mg'),
    '43/7.1.3/0662': mistyped('LISO 2,5', 'lisinopril both 2.5 mg and 0.5 mg per tablet, likely 2.5 mg'),
    '44/11.4.3/0338': mistyped('NEXOMEP 40', 'esomeprazole 4 mg per tablet, likely 40 mg'),

    // Percentages: 2% is 20 mg per g
    'A40/15.1/0048': mistyped('CEPROLEN EYE DROPS', 'ciprofloxacin 0.3 g per mL, likely 0.3%'),
    '43/20.1.6/1139': mistyped('BANOGON OINTMENT', 'mupirocin 2 mg per g, likely 2%'),
    '31/20.2.8/0549': mistyped('BETA-VIRA TOPICAL CREAM', 'aciclovir 5 mg per g, likely 5%'),
    '47/16.1/0790': mistyped('OXYMETAZOLINE 0,025 MEDIRITE', 'oxymetazoline 0.025 mg per mL, likely 0.025%'),
    '47/16.1/0791': mistyped('OXYMETAZOLINE 0,05 MEDIRITE', 'oxymetazoline 0.05 mg per mL, likely 0.05%'),
    'V/16.1/296': mistyped('ILIADIN KIDS- NOSE DROPS', 'oxymetazoline 0.025 mg per mL, likely 0.025%'),

    // The amount in one volume, said to be in another
    '59/28/0231': mistyped('JOPAMIRON 370 (500 ml)', 'iodine 185 g per mL, likely per 500 mL'),
    'M/34/285': mistyped('SABATANE 0,02 %', 'chlorhexidine 0.2 g per "1 0000 ml", likely per 1000 mL'),
    '27/24/0118': mistyped('MEDSOL RINGER-LACTATE INJECTION BP*', 'sodium chloride 6 g per 100 mL, likely per 1000 mL'),
    'X/2.7/392': mistyped('FEVERPAIN', 'paracetamol 2.4 g per 5 mL, likely per 100 mL'),
    '30/28/0159': mistyped('OMNISCAN 5 ml', 'gadodiamide 287 mg per 5 mL, likely per mL'),
    '46/26/0212': mistyped('OPLAXIN 50 mg', 'oxaliplatin 50 mg per mL, likely per vial'),
    '46/26/0213': mistyped('OPLAXIN 100 mg', 'oxaliplatin 100 mg per mL, likely per vial'),
    '52/26/0265': mistyped('EUROTAX 140 mg', 'docetaxel 140 mg per mL, likely per vial'),
    '44/26/0379': mistyped('ACCORD-PACLITAXEL 300', 'paclitaxel 300 mg per 5 mL, likely per 50 mL'),
    '44/26/0376': mistyped('PACLITAXEL 300 EUROLAB', 'paclitaxel 300 mg per 5 mL, likely per 50 mL'),
    '41/26/1097': mistyped('LOXAT 300', 'paclitaxel 300 mg per 5 mL, likely per 50 mL'),
    '53/26/0506': mistyped('BLITZIMA 100 mg', 'rituximab 100 mg per 50 mL, likely per 10 mL'),
    '55/8.2/0013': mistyped('CRUSIA 100', 'enoxaparin 100 mg per 0.1 mL, likely per 1 mL'),
    '56/8.2/0819': mistyped('IVENOXIN 100', 'enoxaparin 100 mg per 10 mL, likely per 1 mL'),
    '52/8.2/0496': mistyped('NOXFIBRA 40', 'enoxaparin 20 mg per 0.4 mL, likely 40 mg'),
    '31/11.4.3/0287': mistyped('RANITIDINE INJECTION PHARMA-Q', 'ranitidine 50 mg per 2 mL in each 1 mL, likely 25 mg'),

    // Milliliters for milligrams
    'A40/20.1.1/0522': mistyped('TOBI 300 mg/5 ml', 'tobramycin 300 mL per 5 mL, likely mg'),
    'A40/20.1.1/0212': mistyped('CEFUROXIME 125 mg/5 ml OETHMAAN', 'cefuroxime 125 mL per 5 mL, likely mg'),
    'W/3.1/52': mistyped('PANAMOR - 75 INJECTION', 'diclofenac 75 mL per 3 mL, likely mg'),
    '5721.10/0738': mistyped('SORROYA 5 mg/1,5 ml', 'somapacitan 5 mL per 1.5 mL, likely mg'),
    '57/21.10/0739': mistyped('SOGROYA 10 mg/1,5 ml', 'somapacitan 10 mL per 1.5 mL, likely mg'),

    // Cut short
    '55/21.13/0343': mistyped('GYNOFLOR', '1x10 CFU of Lactobacillus acidophilus per tablet, likely 10 to a power that was lost'),

    // Said twice over
    'F/24/64': mistyped('REHYDRATION SOLUTION FRESENIUS', 'both 50 g of dextrose and 50 g of glucose, likely one and the same'),

    // Another form than the trade name says
    'Q/20.2.6/0103': mistyped('ANAEROBYL INJECTION 500 mg', 'an injection registered as a tablet'),
    'L/2.6/52': mistyped('URBANOL 5 mg CAPSULES', 'capsules registered as a tablet'),
    'F/13.4.1/176': mistyped('DERMOVATE CREAM', 'a cream registered as an ointment'),
    'A40/13.4.1/0035': mistyped('CLOBEX SHAMPOO', 'a shampoo registered as a cream'),
    '54/20.2.8/0429': mistyped('PREVYMIS 240 mg tablets', 'tablets registered as a vial of 12 mL'),
  },
  ZW: {
    '99/16.7/3507': mistyped('CYTOTEC', 'misoprostol 200 mg per tablet, likely ug'),
    '2000/14.17/3648': mistyped('METROGEL V', 'metronidazole 37.5 g per 5 g, likely mg'),
    '2019/14.19/5905': mistyped('CALAMINE LOTION', 'calamine 0.15 mg per g, likely g'),
    '85/18.8/1481': mistyped('MARVELON 28', 'desogestrel 0.015 mg per tablet, likely 0.15 mg'),
    '2016/7.1.2/5247': mistyped('CURITAZ 4.5', 'piperacillin 4 mg, likely g'),
    '2019/19.9/5827': mistyped('ALLERCROM', 'cromoglicate 2% by volume, likely by weight'),

    // Pain and fever
    '93/2.2/2825': swapped('CO-CODAMOL', 'codeine 500 mg'),
    '98/2.2/3439': swapped('GIGAPYN', 'codeine 500 mg'),
    '95/2.2/3020': swapped('NOVADOL CO', 'codeine 500 mg'),
    '77/2.2/953': swapped('PANADENE', 'codeine 500 mg'),
    '2017/2.2/5465': swapped('PARCODIN', 'codeine 500 mg'),
    '2015/2.2/5111': swapped('ENSEDOL', 'codeine 250 mg'),
    '2016/2.2/5239': swapped('GENPAYNE', 'codeine 250 mg'),
    '2014/2.2/4884': swapped('MYPRODOL', 'codeine 250 mg'),
    '2002/4.1/4031': swapped('VARIGESIC', 'codeine 300 mg'),
    '2007/2.2/4484': swapped('ADCO-DOL', 'caffeine 450 mg and codeine 45 mg'),
    '2014/2.2/4885': swapped('BETAPYN', 'caffeine 450 mg and codeine 50 mg'),
    '2016/2.2/5163': swapped('PARATRAM', 'tramadol 325 mg'),
    '2014/2.2/4850': swapped('TRAMACET', 'tramadol 325 mg'),
    '99/2.2/3559': swapped('BESEMAX', 'orphenadrine 450 mg'),
    '5/2.9/388': swapped('KIDDY SOOTHING', 'diphenhydramine 120 mg per 5 mL'),

    // Colds, allergies and sore throats
    '2015/22.2.5/5080': swapped('FLUMED', 'chlorphenamine 500 mg'),
    '75/22.2.5/544': swapped('FLUMEL', 'phenylephrine 500 mg'),
    '2016/22.2.5/5281': swapped('CORILIEF', 'diphenhydramine 500 mg'),
    '77/22.2.5/882': swapped('ACTIFED COLD SYRUP', 'triprolidine 30 mg'),
    '79/20.3.5/866': swapped('CEPACOL PLUS ORIGINAL LOZENGE', 'cetylpyridinium 10 mg'),
    '81/20.3.5/5980': swapped('DECALETS', 'dequalinium 2.5 mg'),

    // Asthma
    '2015/22.1.4/5095': swapped('SERETIDE 25/50 INHAILER', 'salmeterol 50 ug'),
    '2015/22.1.4/5096': swapped('SERETIDE 25/125 INHAILER', 'salmeterol 125 ug'),
    '2015/22.1.4/5097': swapped('SERETIDE 25/250 INHAILER', 'salmeterol 250 ug'),
    '2016/22.1.4/5269': swapped('COMBIWAVE SF', 'salmeterol 125 ug'),
    '2017/22.1.4/5430': swapped('SEROCORT 125 INHALER (CFC FREE)', 'salmeterol 125 ug'),
    '2017/22.1.1/5338': swapped('SEROCORT 250 INHALER (CFC FREE)', 'salmeterol 250 ug'),

    // Blood pressure and diabetes
    '90/12.5.1/2395': swapped('HCT/AMILORIDE CO', 'amiloride 50 mg'),
    '2017/12.3.5/5432': swapped('EXFORGE HCT', 'hydrochlorothiazide 160 mg'),
    '2017/12.3.5/5418': swapped('DYNAVAL', 'hydrochlorothiazide 160 mg'),
    '2017/12.3.5/5416': swapped('DYNAVAL CO', 'hydrochlorothiazide 80 mg'),
    '2017/12.3.5/5425': swapped('HYDROCHLOROTHIAZIDE; LOSARTAN POTASSIUM', 'hydrochlorothiazide 50 mg'),
    '2015/12.3.5/5049': swapped('TOZAAR-H', 'hydrochlorothiazide 50 mg'),
    '2017/12.3.5/5369': swapped('MYPRILIC', 'hydrochlorothiazide 20 mg'),
    '2017/12.3.5/5370': swapped('MYPRILIC', 'hydrochlorothiazide 10 mg'),
    '2015/17.7/5028': swapped('GALVUS MET', 'vildagliptin 500 mg'),
    '2015/17.7/5029': swapped('GALVUS MET', 'vildagliptin 850 mg'),
    '2015/17.7/5030': swapped('GALVUS MET', 'vildagliptin 1000 mg'),

    // HIV, tuberculosis and malaria
    '2019/7.13/5779': swapped('COBICISTAT; DARUNAVIR', 'cobicistat 800 mg'),
    '2015/7.13/5068': swapped('LAMIVUDINE; NEVIRAPINE; ZIDOVUDINE', 'nevirapine 300 mg'),
    '2013/7.13/4792': swapped('VIRADAY', 'tenofovir disoproxil 600 mg'),
    '2012/7.13/4727': swapped('TENVIR EM', 'emtricitabine 300 mg'),
    '2018/7.13/5551': swapped('TAVIN EM', 'emtricitabine 300 mg'),
    '2018/7.3/5639': swapped('RIFAMPICIN; ISONIAZID', 'isoniazid 75 mg'),
    '2000/7.5/3802': swapped('AMALAR', 'pyrimethamine 500 mg'),
    '73/7.5/112': swapped('DELTAPRIM', 'pyrimethamine 100 mg'),

    // Contraceptives
    '2018/21.2.1/5597': swapped('LEVONORGESTREL; ETHINYL ESTRADIOL', 'ethinylestradiol 0.15 mg'),
    '2012/12.2.1/4769': swapped('ZINNIA P', 'ethinylestradiol 150 ug'),
    '2004/21.2.1/4239': swapped('LUSIA-F', 'ethinylestradiol 0.3 mg'),
    '2003/20.2.1/4150': swapped('MINESSE', 'ethinylestradiol 60 ug'),
    '91/21.2.1/2443': swapped('MINULET', 'ethinylestradiol 0.075 mg'),
    '87/21.2.1/2037': swapped('MICROGYNON 30', 'ethinylestradiol 0.15 mg'),
    '2014/21.2.1/4923': swapped('CONTROL-L', 'ethinylestradiol 0.15 mg'),

    // Others
    '94/16.1/2875': swapped('DIGESTIF RENNIE', 'magnesium carbonate 680 mg'),
    '95/16.1/2896': swapped('DIGESTIF RENNIE (SPEARMINT)', 'magnesium carbonate 680 mg'),
    '98/19.2.2/3375': swapped('PYRIMON', 'dexamethasone 1%'),
    '2014/19.10/4824': swapped('DUOTRAV', 'travoprost 5 mg'),
    '92/23.2.1/2664': swapped('SODIUM CHLORIDE 0.9% AND DEXTROSE 5%', 'glucose 0.9%'),
  },
}
