---
title: Torch 基本知识
---
## torch.nn

### functional

#### Leaky ReLU

$$
\displaystyle{ \text{leaky\_relu} \left( x \right) = \left\lbrace \begin{array}{ll} x & x \geqslant 0 \\ \alpha x & x < 0 \end{array} \right. }
$$

### Module

所有神经网络模型的基类

```python
import torch.nn as nn
import torch.nn.functional as F

class Model(nn.Module):
    def __init__(self):
        super().__init__() # 需要预先初始化
        self.conv1 = nn.Conv2d(1, 20, 5)
        self.conv2 = nn.Conv2d(20, 20, 5)

    def forward(self, x):
        x = F.relu(self.conv1(x))
        return F.relu(self.conv2(x))
```

### Linear

生成一个线性变换

```python
import torch
from torch.nn import Linear
m = Linear(in_features=20, out_features=30)
i = torch.randn(128, 20)
o = m(i)
print(i.size()) # [128, 20]
print(o.size()) # [128, 30]
```

## torch_geometric.nn

### HeteroConv

一种计算异构图卷积的通用包装器

```python
conv1 = HeteroConv({
	'ligand': SAGEConv((-1, -1), hidden_channels),
	'to': SAGEConv((-1, -1), hidden_channels),
	'protein': SAGEConv((-1, -1), hidden_channels),
})
```

### conv.SAGEConv

以抽样聚合算法命名，用于在图的节点之间传播信息。SAGEConv 中，图中每个节点都由一个特征向量表示。在层的向前传递过程中，SAGEConv 从每个节点的邻居聚集信息，并使用它来更新节点的特征向量。聚合是通过对节点邻居的特征向量应用一个可训练的函数来完成的，然后将更新后的节点特征向量作为其自身特征向量和聚合信息的函数来计算。

`in_channels`, `out_channels`

### models.MLP

多层感知器

## torch_geometric.data

### HeteroData

描述异质图的数据

```python
from torch_geometric.data import HeteroData

data = HeteroData()

# 创建两种节点类型："paper" 和 "author"，保存一个特征矩阵:
data['paper'].x = torch.randn(num_papers, num_paper_features)
data['author'].x = torch.randn(num_authors, num_authors_features)

# 创建边类型 "(author, writes, paper)"，建立图的连接
data['author', 'writes', 'paper'].edge_index = ...  # [2, num_edges]

data['paper'].num_nodes
>>> 23

data['author', 'writes', 'paper'].num_edges
>>> 52

# PyTorch tensor functionality:
data = data.pin_memory()
data = data.to('cuda:0', non_blocking=True)
```

#### metadata() -> Tuple[List[str], List[Tuple[str, str, str]]]

获取异质图数据的大致信息，包括节点类型，边类型。

```python
data = HeteroData()
data['paper'].x = ...
data['author'].x = ...
data['author', 'writes', 'paper'].edge_index = ...

print(data.metadata())
>>> (['paper', 'author'], [('author', 'writes', 'paper')])
node_type, edge_type = data.metadata()
```

### Data

描述同质图的数据

- **x** ([_torch.Tensor_](https://pytorch.org/docs/master/tensors.html#torch.Tensor "(in PyTorch vmaster (2.1.0a0+git78ad800 ))")_,_ _optional_) – Node feature matrix with shape `[num_nodes, num_node_features]`. (default: [`None`](https://docs.python.org/3/library/constants.html#None "(in Python v3.11)"))
- **edge_index** (_LongTensor__,_ _optional_) – Graph connectivity in COO format with shape `[2, num_edges]`. (default: [`None`](https://docs.python.org/3/library/constants.html#None "(in Python v3.11)"))
- **edge_attr** ([_torch.Tensor_](https://pytorch.org/docs/master/tensors.html#torch.Tensor "(in PyTorch vmaster (2.1.0a0+git78ad800 ))")_,_ _optional_) – Edge feature matrix with shape `[num_edges, num_edge_features]`. (default: [`None`](https://docs.python.org/3/library/constants.html#None "(in Python v3.11)"))
- **y** ([_torch.Tensor_](https://pytorch.org/docs/master/tensors.html#torch.Tensor "(in PyTorch vmaster (2.1.0a0+git78ad800 ))")_,_ _optional_) – Graph-level or node-level ground-truth labels with arbitrary shape. (default: [`None`](https://docs.python.org/3/library/constants.html#None "(in Python v3.11)"))

## 训练和测试一般的写法

### 训练

```python
for epoch in range(n_epochs):
	model.train()              # 切换到训练模式
	for x, y in tr_set:        # 从 data_loader 读取数据
		optimizer.zero_grad()  # 设置梯度为 0
		x, y = x.to(device), y.to(device)
		pred = model(x)        # 计算输出结果
		loss = criterion(pred, y)  # 计算损失
		loss.backword()        # 计算梯度
		optimizer.step()       # 根据优化器更新模型
```

### 验证

```python
model.eval()                   # 切换到验证模式
total_loss = 0
for x, y in dv_set:            # 从验证集 data_loader 读取
	x, y = x.to(device), y.to(device)
	with torch.no_grad():      # 不计算梯度
		pred = model(x)
		loss = criterion(pred, y)
	total_loss += loss.cpu().item() * len(x)
avg_loss = total_loss / len(dv_set.dataset)
```

### 测试

```python
model.eval()
preds = []
for x in tt_set:
	x = x.to(device)
	with torch.no_grad():
		pred = model(x)
		preds.append(pred.cpu())
```

## 训练和测试的代码实现

### 划分训练集和测试集

```python
def split_sets_to_binary(data_pkl: str):
	with open(data_pkl) as fin:
		data: List[Tuple[Data, Data, HeteroData, Tensor, str]] = pickle.load(fin)
	random.seed(1919810)
	random.shuffle(data)
	validate_data, train_data = data[:1000], data[1000:]

	with open('./dataset/train.pkl', 'wb') as f_train,
	     open('./dataset/validate.pkl', 'wb') as f_validate:
	     pickle.dump(train_data, f_train)
	     pickle.dump(validate_data, f_validate)
```

### 将数据转换到 GPU 计算

```python
def set_gpu(data: Iterable[Data], device):
	return list(map(lambda d: d.to(device), data))
```

### 计算误差

```python
def calc_err(predict: Tensor, target: Tensor):
	x = predict - target
	mae = torch.abs(x)
	rmse = torch.pow(x, 2)
	return mae.tolist(), rmse.tolist()
```

### 平均误差

```python
def mean_err(model, val_loader, device):
	model.eval()
	mae = []
	rmse = []
	for data in val_loader:
		with torch.no_grad():
			data = set_gpu(data, device)
			predice = model(data)
			batch_mae, batch_rmse = calc_err(predict, data[0].y)
			mae += batch_mae
			rmse += batch_rmse
	return np.mean(mae), np.sqrt(np.mean(rmse))
```

## 机器学习

### 线性回归和逻辑斯蒂回归

|                      | Logistic Regression                                                                                                                                                                                                                                                      | Linear Regression                                                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Function set         | $\displaystyle{ f _{ w , b } \left( x \right) = \sigma \left( \sum _{ i } w _{ i } x _{ i } + b \right) }$                                                                                                                                                             | $\displaystyle{ f _{ w , b } = \sum _{ i } w _{ i } x _{ i } + b }$                                                                                                                                                                                                                        |
| Output               | $[0, 1]$                                                                                                                                                                                                                                                               | Any value                                                                                                                                                                                                                                                                                    |
| Goodness of function | Training data: $\displaystyle{ \left( x ^{ n } , \hat{ y } ^{ n } \right) }$  $\displaystyle{ \hat{ y } ^{ n } }$: 1 for Class 1, 0 for Class 2  $\displaystyle{ L \left( f \right) = \sum _{ n } C \left( f \left( x ^{ n } \right) , \hat{ y } ^{ n } \right) }$ | Training data: $\displaystyle{ \left( x ^{ n } , \hat{ y } ^{ n } \right) }$                 $\displaystyle{ \hat{ y } ^{ n } }$: a real number $\displaystyle{ L \left( f \right) = \frac{ 1 }{ 2 } \sum _{ n } \left( f \left( x ^{ n } \right) - \hat{ y } ^{ n } \right) ^{ 2 } }$ |
| Find the best fn     | $\displaystyle{ w _{ i } \leftarrow w _{ i } - \eta \sum _{ n } - \left( \hat{ y } ^{ n } - f _{ w , b } \left( x ^{ n } \right) \right) x _{ i } ^{ n } }$                                                                                                            | The same                                                                                                                                                                                                                                                                                     |

> [!tip] 💡 Cross Entropy
> $\displaystyle{ C \left( f \left( x ^{ n } \right) , \hat{ y } ^{ n } \right) = - \left[ \hat{ y } ^{ n } \ln f \left( x ^{ n } \right) + \left( 1 - \hat{ y } ^{ n } \right) \ln \left( 1 - f \left( x ^{ n } \right) \right) \right] }$

$$
\displaystyle{ \begin{aligned}- \ln L \left( w , b \right) & = \sum _{ n } - \left[ \hat{ y } ^{ n } \ln f _{ w , b } \left( x ^{ n } \right) + \left( 1 - \hat{ y } ^{ n } \right) \ln \left( 1 - f _{ w , b } \left( x ^{ n } \right) \right) \right] \\ \frac{ \partial \left( - \ln L \left( w , b \right) \right) }{ \partial w _{ i } } & = \sum _{ n } - \left[ \hat{ y } ^{ n } \frac{ \partial \ln f _{ w , b } \left( x ^{ n } \right) }{ \partial w _{ i } } + \left( 1 - \hat{ y } ^{ n } \right) \frac{ \partial \ln \left( 1 - f _{ w , b } \left( x ^{ n } \right) \right) }{ \partial w _{ i } } \right] \\ & = \sum _{ n } - \left[ \hat{ y } ^{ n } \left( 1 - f _{ w , b } \left( x ^{ n } \right) \right) x _{ i } ^{ n } - \left( 1 - \hat{ y } ^{ n } \right) f _{ w , b } \left( x ^{ n } \right) x _{ i } ^{ n } \right] \\ & = \sum _{ n } - \left( \hat{ y } ^{ n } - f _{ w , b } \left( x ^{ n } \right) \right) x _{ i } ^{ n }\end{aligned} }
$$

$$
\displaystyle{ w _{ i } \leftarrow w _{ i } - \eta \sum _{ n } - \left( \hat{ y } ^{ n } - f _{ w , b } \left( x ^{ n } \right) \right) x _{ i } ^{ n } }
$$

$$
\displaystyle{ \begin{aligned}\frac{ \partial \ln f \left( x ^{ n } \right) }{ \partial w _{ i } } & = \frac{ \partial \ln f \left( x ^{ n } \right) }{ \partial z } \frac{ \partial z }{ \partial w _{ i } }\end{aligned} }
$$
