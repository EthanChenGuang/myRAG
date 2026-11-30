#!/usr/bin/env python3
"""极简对比学习：一眼看清 loss.backward() 如何在改权重。

不依赖 myRAG bundle；只需 PyTorch（uv sync --extra finetune 已含 torch）。

  cd eval
  uv run python scripts/demo_contrastive_backprop.py

对应真训：anchor≈问题，positive≈正确段落，negatives≈难负例；
CachedMultipleNegativesRankingLoss + SentenceTransformerTrainer 做的是同一件事，只是模型更大、数据在 kit 里。
"""

from __future__ import annotations

import math

import torch
import torch.nn as nn
import torch.nn.functional as F


class ToyEncoder(nn.Module):
    """把「词袋 id」映成向量。真训里是 Transformer，这里是小线性层，方便看梯度。"""

    def __init__(self, vocab_size: int, dim: int, seed: int = 0) -> None:
        super().__init__()
        torch.manual_seed(seed)
        self.embed = nn.Embedding(vocab_size, dim)
        self.proj = nn.Linear(dim, dim, bias=False)

    def forward(self, token_ids: torch.Tensor) -> torch.Tensor:
        # token_ids: (batch, n_tokens) -> 平均池化 -> 投影 -> 单位向量
        x = self.embed(token_ids).mean(dim=1)
        x = self.proj(x)
        return F.normalize(x, dim=-1)


def contrastive_loss(
    anchor: torch.Tensor,
    positive: torch.Tensor,
    negatives: torch.Tensor,
) -> torch.Tensor:
    """一项 anchor 对 1 个 positive + K 个 negative 的 softmax 损失（MNRL 的玩具版）。"""
    # positives: (B, D), negatives: (B, K, D)
    pos_score = (anchor * positive).sum(dim=-1, keepdim=True)  # (B, 1)
    neg_score = torch.bmm(negatives, anchor.unsqueeze(-1)).squeeze(-1)  # (B, K)
    logits = torch.cat([pos_score, neg_score], dim=1) / 0.05  # 温度 0.05
    labels = torch.zeros(anchor.size(0), dtype=torch.long, device=anchor.device)
    return F.cross_entropy(logits, labels)


def cosine(a: torch.Tensor, b: torch.Tensor) -> float:
    return float(F.cosine_similarity(a.unsqueeze(0), b.unsqueeze(0)).item())


def main() -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    vocab = 32
    dim = 16
    model = ToyEncoder(vocab, dim).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=3e-2)

    # 三条「句子」用假 token id 表示
    anchor_ids = torch.tensor([[1, 2, 3]], device=device)
    positive_ids = torch.tensor([[1, 2, 9]], device=device)  # 与 anchor 共享 1,2 → 应拉近
    neg1_ids = torch.tensor([[20, 21, 22]], device=device)
    neg2_ids = torch.tensor([[25, 26, 27]], device=device)

    with torch.no_grad():
        a0 = model(anchor_ids)[0]
        p0 = model(positive_ids)[0]
        n0 = model(neg1_ids)[0]
        print("=== 训练前（余弦相似度）===")
        print(f"  anchor ↔ positive: {cosine(a0, p0):.4f}")
        print(f"  anchor ↔ negative1: {cosine(a0, n0):.4f}")

    negatives_ids = torch.stack([neg1_ids, neg2_ids], dim=1)  # (1, 2, 3)

    print("\n=== 训练 200 step（每步：forward → loss → backward → step）===\n")
    for step in range(1, 201):
        optimizer.zero_grad()
        anchor = model(anchor_ids)
        positive = model(positive_ids)
        # 编码每个 negative 行
        neg_list = [model(negatives_ids[:, i, :]) for i in range(negatives_ids.size(1))]
        negatives = torch.stack(neg_list, dim=1)
        loss = contrastive_loss(anchor, positive, negatives)
        loss.backward()
        optimizer.step()
        if step in (1, 50, 100, 200):
            print(f"  step {step:3d}  loss={loss.item():.4f}")

    with torch.no_grad():
        a1 = model(anchor_ids)[0]
        p1 = model(positive_ids)[0]
        n1 = model(neg1_ids)[0]
        print("\n=== 训练后（同一对文本，向量已变）===")
        print(f"  anchor ↔ positive: {cosine(a1, p1):.4f}  （期望升高）")
        print(f"  anchor ↔ negative1: {cosine(a1, n1):.4f}  （期望降低）")

    # 展示：某一层的权重确实变了
    fresh = ToyEncoder(vocab, dim, seed=1).to(device)
    delta = (model.proj.weight - fresh.proj.weight).abs().mean().item()
    print(f"\n  proj 权重相对随机初值的平均差: {delta:.6f}（>0 表示参数被更新过）")


if __name__ == "__main__":
    main()