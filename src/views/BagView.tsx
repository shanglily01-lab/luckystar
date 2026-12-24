import { AccountGate } from '../components/AccountGate';
import { Inventory, type Trip } from '../temple/Inventory';

export function BagView({onLogin,onTravel,onCheckin}: {
  onLogin:()=>void;
  onTravel:(trip:Trip)=>void;
  onCheckin:()=>void;
}) {
  return <AccountGate onLogin={onLogin}>
    {()=><section className="sheet inventory-page">
      <h1>随身背包</h1>
      <Inventory onLogin={onLogin} onCheckin={onCheckin} onTravel={onTravel}/>
    </section>}
  </AccountGate>
}
