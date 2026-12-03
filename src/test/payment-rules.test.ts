import { describe, expect, it } from 'vitest';
import { applyPayment, dayKey, dayReport, type State, type Receipt } from '@/lib/ledger';
import { whatsappPhone } from '@/lib/payment-message';
const state: State = { merchant:null, products:[], customers:[{id:'a',name:'زبون',balance:12000,txns:[]}],log:[],cashToday:0,salesToday:0,salesYesterday:0 };
const receipt: Receipt = { reference:'100',provider:'صرافة',currency:'YER',date:'',sender:'',recipient:'' };
const date='2026-12-03T07:00:00Z';
describe('transfer settlement', () => {
 it('a partial 5000 transfer leaves 7000 and zero physical cash', () => {const next=applyPayment(state,'a',5000,date,receipt);expect(next.customers[0]?.balance).toBe(7000);expect(next.cashToday).toBe(0);expect(dayReport(next.log,dayKey(date)).transfers).toBe(5000);expect(dayReport(next.log,dayKey(date)).cashCollected).toBe(0);});
 it('full settlement of 12000 leaves zero debt',()=>expect(applyPayment(state,'a',12000,date,receipt).customers[0]?.balance).toBe(0));
 it('a duplicate reference cannot deduct again',()=>{const next=applyPayment(state,'a',5000,date,receipt);expect(()=>applyPayment(next,'a',5000,date,receipt)).toThrow();});
 it('overpayment cannot deduct',()=>expect(()=>applyPayment(state,'a',12001,date,receipt)).toThrow());
 it('cash collection stays physical cash',()=>{const next=applyPayment(state,'a',5000,date);expect(next.cashToday).toBe(5000);expect(dayReport(next.log,dayKey(date)).cashCollected).toBe(5000);});
 it('Yemeni local phone gets international dialing code',()=>expect(whatsappPhone('٧٧٧١٢٣٤٥٦')).toBe('967777123456'));
});
