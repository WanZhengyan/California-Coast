// Future stages have fixed one-time culture prices. Earlier policies remain in force.
export const FUTURE_CIVICS={
  climateCompacts:{name:'Climate Adaptation Compacts',era:'future',tier:1,cost:240,requires:['researchEndowments','mobilization'],
    food:2,description:'Each city gains 2 food per harvest from shared water reserves and climate planning.'},
  housingGuarantees:{name:'Housing Guarantees',era:'future',tier:2,cost:320,requires:['climateCompacts'],
    housing:2,description:'Every city gains 2 housing spaces, including cities founded after adoption.'},
  circularProcurement:{name:'Circular Procurement',era:'future',tier:3,cost:420,requires:['housingGuarantees'],
    production:3,description:'Reusing construction materials gives each city 3 extra production per harvest.'},
  knowledgeCommons:{name:'Open Knowledge Commons',era:'future',tier:4,cost:540,requires:['circularProcurement'],
    science:2,culture:2,description:'Open research and public collections earn 2 science and 2 culture per city each harvest.'},
  participatoryBudgeting:{name:'Participatory Budgeting',era:'future',tier:5,cost:680,requires:['knowledgeCommons'],
    capital:3,influence:2,description:'Residents direct local spending. Each city earns 3 extra gold and 2 influence per harvest.'}
};

// Older research catalogs include California Expositions and Civil Mobilization.
export const LEGACY_FUTURE_CIVICS={...FUTURE_CIVICS,
  climateCompacts:{...FUTURE_CIVICS.climateCompacts,requires:['exposition','mobilization']}};
