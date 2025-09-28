import { describe, it, expect, beforeEach } from "vitest";
import { ClarityValue, noneCV, principalCV, stringAsciiCV, tupleCV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_PROPOSAL_ID = 101;
const ERR_INVALID_AMOUNT = 102;
const ERR_INVALID_MILESTONE = 103;
const ERR_INVALID_RECIPIENT = 104;
const ERR_ESCROW_NOT_FOUND = 105;
const ERR_ESCROW_ALREADY_RELEASED = 106;
const ERR_INVALID_TIMESTAMP = 110;
const ERR_INVALID_SIGNATURE_COUNT = 111;
const ERR_MULTI_SIG_NOT_MET = 112;
const ERR_INVALID_STATUS = 113;
const ERR_MAX_ESCROWS_EXCEEDED = 121;
const ERR_INVALID_MIN_RELEASE_AMOUNT = 122;
const ERR_INVALID_MAX_RELEASE_AMOUNT = 123;
const ERR_INVALID_LOCK_PERIOD = 124;
const ERR_INVALID_RELEASE_THRESHOLD = 125;
const ERR_INVALID_MULTI_SIG_THRESHOLD = 126;
const ERR_INVALID_ESCROW_TYPE = 127;
const ERR_INVALID_CURRENCY = 128;
const ERR_INVALID_LOCATION = 129;
const ERR_INVALID_MILESTONE_COUNT = 130;

interface Escrow {
  proposalId: number;
  amount: number;
  recipient: string;
  milestone: number;
  timestamp: number;
  creator: string;
  status: string;
  escrowType: string;
  currency: string;
  location: string;
  releaseThreshold: number;
  lockPeriod: number;
  minReleaseAmount: number;
  maxReleaseAmount: number;
  milestoneCount: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class EscrowManagerMock {
  state: {
    nextEscrowId: number;
    maxEscrows: number;
    creationFee: number;
    tokenContract: string;
    auditContract: string;
    recipientRegContract: string;
    proposalContract: string;
    votingContract: string;
    oracleContract: string;
    multiSigThreshold: number;
    escrows: Map<number, Escrow>;
    escrowSignatures: Map<number, string[]>;
    escrowsByProposal: Map<number, number>;
  } = {
    nextEscrowId: 0,
    maxEscrows: 10000,
    creationFee: 500,
    tokenContract: "SP000000000000000000002Q6VF78.aid-token",
    auditContract: "SP000000000000000000002Q6VF78.audit-log",
    recipientRegContract: "SP000000000000000000002Q6VF78.recipient-registry",
    proposalContract: "SP000000000000000000002Q6VF78.proposal-system",
    votingContract: "SP000000000000000000002Q6VF78.voting-mechanism",
    oracleContract: "SP000000000000000000002Q6VF78.verification-oracle",
    multiSigThreshold: 3,
    escrows: new Map(),
    escrowSignatures: new Map(),
    escrowsByProposal: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  tokenTransfers: Array<{ amount: number; from: string; to: string }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextEscrowId: 0,
      maxEscrows: 10000,
      creationFee: 500,
      tokenContract: "SP000000000000000000002Q6VF78.aid-token",
      auditContract: "SP000000000000000000002Q6VF78.audit-log",
      recipientRegContract: "SP000000000000000000002Q6VF78.recipient-registry",
      proposalContract: "SP000000000000000000002Q6VF78.proposal-system",
      votingContract: "SP000000000000000000002Q6VF78.voting-mechanism",
      oracleContract: "SP000000000000000000002Q6VF78.verification-oracle",
      multiSigThreshold: 3,
      escrows: new Map(),
      escrowSignatures: new Map(),
      escrowsByProposal: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.tokenTransfers = [];
  }

  setMultiSigThreshold(newThreshold: number): Result<boolean> {
    if (this.caller !== "ST1TEST") return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newThreshold <= 0 || newThreshold > 10) return { ok: false, value: ERR_INVALID_MULTI_SIG_THRESHOLD };
    this.state.multiSigThreshold = newThreshold;
    return { ok: true, value: true };
  }

  createEscrow(
    proposalId: number,
    amount: number,
    recipient: string,
    milestone: number,
    escrowType: string,
    currency: string,
    location: string,
    releaseThreshold: number,
    lockPeriod: number,
    minReleaseAmount: number,
    maxReleaseAmount: number,
    milestoneCount: number
  ): Result<number> {
    if (this.state.nextEscrowId >= this.state.maxEscrows) return { ok: false, value: ERR_MAX_ESCROWS_EXCEEDED };
    if (proposalId <= 0) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (amount <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
    if (milestone <= 0) return { ok: false, value: ERR_INVALID_MILESTONE };
    if (recipient === this.caller) return { ok: false, value: ERR_INVALID_RECIPIENT };
    if (!["health-aid", "emergency", "development"].includes(escrowType)) return { ok: false, value: ERR_INVALID_ESCROW_TYPE };
    if (!["AID", "STX", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (!location || location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (releaseThreshold <= 0 || releaseThreshold > 100) return { ok: false, value: ERR_INVALID_RELEASE_THRESHOLD };
    if (lockPeriod <= 0) return { ok: false, value: ERR_INVALID_LOCK_PERIOD };
    if (minReleaseAmount <= 0) return { ok: false, value: ERR_INVALID_MIN_RELEASE_AMOUNT };
    if (maxReleaseAmount <= 0) return { ok: false, value: ERR_INVALID_MAX_RELEASE_AMOUNT };
    if (milestoneCount > 20) return { ok: false, value: ERR_INVALID_MILESTONE_COUNT };
    this.tokenTransfers.push({ amount, from: this.caller, to: "contract" });
    const id = this.state.nextEscrowId;
    const escrow: Escrow = {
      proposalId,
      amount,
      recipient,
      milestone,
      timestamp: this.blockHeight,
      creator: this.caller,
      status: "locked",
      escrowType,
      currency,
      location,
      releaseThreshold,
      lockPeriod,
      minReleaseAmount,
      maxReleaseAmount,
      milestoneCount,
    };
    this.state.escrows.set(id, escrow);
    this.state.escrowsByProposal.set(proposalId, id);
    this.state.nextEscrowId++;
    return { ok: true, value: id };
  }

  addSignature(escrowId: number): Result<boolean> {
    const escrow = this.state.escrows.get(escrowId);
    if (!escrow) return { ok: false, value: ERR_ESCROW_NOT_FOUND };
    if (escrow.status !== "locked") return { ok: false, value: ERR_INVALID_STATUS };
    let sigs = this.state.escrowSignatures.get(escrowId) || [];
    if (sigs.length + 1 > 10) return { ok: false, value: ERR_INVALID_SIGNATURE_COUNT };
    sigs.push(this.caller);
    this.state.escrowSignatures.set(escrowId, sigs);
    return { ok: true, value: true };
  }

  releaseEscrow(escrowId: number): Result<boolean> {
    const escrow = this.state.escrows.get(escrowId);
    if (!escrow) return { ok: false, value: ERR_ESCROW_NOT_FOUND };
    if (escrow.status !== "locked") return { ok: false, value: ERR_ESCROW_ALREADY_RELEASED };
    if (this.blockHeight < escrow.timestamp + escrow.lockPeriod) return { ok: false, value: ERR_INVALID_TIMESTAMP };
    const sigs = this.state.escrowSignatures.get(escrowId) || [];
    if (sigs.length < this.state.multiSigThreshold) return { ok: false, value: ERR_MULTI_SIG_NOT_MET };
    this.tokenTransfers.push({ amount: escrow.amount, from: "contract", to: escrow.recipient });
    const updated: Escrow = { ...escrow, status: "released" };
    this.state.escrows.set(escrowId, updated);
    return { ok: true, value: true };
  }

  getEscrowCount(): Result<number> {
    return { ok: true, value: this.state.nextEscrowId };
  }
}

describe("EscrowManager", () => {
  let contract: EscrowManagerMock;
  beforeEach(() => {
    contract = new EscrowManagerMock();
    contract.reset();
  });
  it("creates an escrow successfully", () => {
    const result = contract.createEscrow(
      1,
      1000,
      "ST2RECIP",
      1,
      "health-aid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const escrow = contract.state.escrows.get(0);
    expect(escrow?.proposalId).toBe(1);
    expect(escrow?.amount).toBe(1000);
    expect(escrow?.recipient).toBe("ST2RECIP");
    expect(escrow?.status).toBe("locked");
    expect(contract.tokenTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "contract" }]);
  });
  it("rejects invalid proposal id", () => {
    const result = contract.createEscrow(
      0,
      1000,
      "ST2RECIP",
      1,
      "health-aid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PROPOSAL_ID);
  });
  it("adds signature successfully", () => {
    contract.createEscrow(
      1,
      1000,
      "ST2RECIP",
      1,
      "health-aid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    const result = contract.addSignature(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const sigs = contract.state.escrowSignatures.get(0);
    expect(sigs).toEqual(["ST1TEST"]);
  });
  it("releases escrow successfully", () => {
    contract.createEscrow(
      1,
      1000,
      "ST2RECIP",
      1,
      "health-aid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    contract.addSignature(0);
    contract.caller = "ST3SIG1";
    contract.addSignature(0);
    contract.caller = "ST4SIG2";
    contract.addSignature(0);
    contract.blockHeight = 30;
    const result = contract.releaseEscrow(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const escrow = contract.state.escrows.get(0);
    expect(escrow?.status).toBe("released");
    expect(contract.tokenTransfers[1]).toEqual({ amount: 1000, from: "contract", to: "ST2RECIP" });
  });
  it("rejects release without enough signatures", () => {
    contract.createEscrow(
      1,
      1000,
      "ST2RECIP",
      1,
      "health-aid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    contract.addSignature(0);
    contract.blockHeight = 30;
    const result = contract.releaseEscrow(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MULTI_SIG_NOT_MET);
  });
  it("sets multi-sig threshold successfully", () => {
    const result = contract.setMultiSigThreshold(4);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.multiSigThreshold).toBe(4);
  });
  it("rejects invalid multi-sig threshold", () => {
    const result = contract.setMultiSigThreshold(11);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_MULTI_SIG_THRESHOLD);
  });
  it("returns correct escrow count", () => {
    contract.createEscrow(
      1,
      1000,
      "ST2RECIP",
      1,
      "health-aid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    contract.createEscrow(
      2,
      2000,
      "ST3RECIP",
      2,
      "emergency",
      "STX",
      "RegionY",
      60,
      60,
      200,
      10000,
      10
    );
    const result = contract.getEscrowCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });
  it("rejects escrow creation with max exceeded", () => {
    contract.state.maxEscrows = 1;
    contract.createEscrow(
      1,
      1000,
      "ST2RECIP",
      1,
      "health-aid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    const result = contract.createEscrow(
      2,
      2000,
      "ST3RECIP",
      2,
      "emergency",
      "STX",
      "RegionY",
      60,
      60,
      200,
      10000,
      10
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_ESCROWS_EXCEEDED);
  });
  it("rejects add signature on non-existent escrow", () => {
    const result = contract.addSignature(99);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ESCROW_NOT_FOUND);
  });
  it("rejects release on non-existent escrow", () => {
    const result = contract.releaseEscrow(99);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ESCROW_NOT_FOUND);
  });
  it("rejects release before lock period", () => {
    contract.createEscrow(
      1,
      1000,
      "ST2RECIP",
      1,
      "health-aid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    contract.addSignature(0);
    contract.caller = "ST3SIG1";
    contract.addSignature(0);
    contract.caller = "ST4SIG2";
    contract.addSignature(0);
    contract.blockHeight = 29;
    const result = contract.releaseEscrow(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_TIMESTAMP);
  });
  it("rejects invalid escrow type", () => {
    const result = contract.createEscrow(
      1,
      1000,
      "ST2RECIP",
      1,
      "invalid",
      "AID",
      "RegionX",
      50,
      30,
      100,
      5000,
      5
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_ESCROW_TYPE);
  });
});