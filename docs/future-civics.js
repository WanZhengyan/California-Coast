// Future stages have fixed one-time culture prices. Earlier policies remain in force.
export const FUTURE_CIVICS={
  climateCompacts:{name:'Climate Adaptation Compacts',era:'future',tier:1,cost:240,requires:['researchEndowments','mobilization'],
    food:2,description:'Each city gains 2 food per harvest from shared water reserves and climate planning.'},
  housingGuarantees:{name:'Housing Guarantees',era:'future',tier:2,cost:360,requires:['climateCompacts'],
    housing:4,description:'Every city gains 4 housing spaces, including cities founded after adoption.'},
  circularProcurement:{name:'Circular Procurement',era:'future',tier:3,cost:540,requires:['housingGuarantees'],
    production:8,description:'Reusing construction materials gives each city 8 extra production per harvest.'},
  knowledgeCommons:{name:'Open Knowledge Commons',era:'future',tier:4,cost:810,requires:['circularProcurement'],
    science:8,culture:8,description:'Open research and public collections earn 8 science and 8 culture per city each harvest.'},
  participatoryBudgeting:{name:'Participatory Budgeting',era:'future',tier:5,cost:1215,requires:['knowledgeCommons'],
    capital:20,influence:12,description:'Residents direct local spending. Each city earns 20 extra gold and 12 influence per harvest.'}
};

// Older research catalogs include California Expositions and Civil Mobilization.
export const LEGACY_FUTURE_CIVICS={...FUTURE_CIVICS,
  climateCompacts:{...FUTURE_CIVICS.climateCompacts,requires:['exposition','mobilization']}};
