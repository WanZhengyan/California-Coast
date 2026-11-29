// Decimal harvests also feed 1.25× military training. Keep thousandths
// stable across repeated turns, purchases, and JSON saves.
export function roundHarvest(amount){
  return Math.round(amount*1000)/1000;
}

export function capacityOutput(amount,percent){
  return roundHarvest(amount*percent/100);
}
