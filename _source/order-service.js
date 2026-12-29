// The trial adapter only creates a transient receipt. It never sends or stores guest data.
export function submitTrialOrder(order) {
  const {lines,total}=order;
  return {
    lines:lines.map(({item,variant,count})=>({
      title:item.title,weight:variant.label,count,amount:variant.price*count
    })),
    total
  };
}
