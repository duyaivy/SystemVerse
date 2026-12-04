import type { LessonViOverlay } from "@/content/learning/vi/types";

export const TRACK_09_VI: Readonly<Record<string, LessonViOverlay>> = {
  // =========================================================================
  // 65. Leader Election
  // =========================================================================
  "t9-65-leader-election": {
    title: "Leader Election (Bầu chọn Leader)",
    subtitle:
      "Chọn coordinator duy nhất, hiện tượng split-brain khi phân mảnh mạng, và vì sao bầu chọn đơn thuần chưa phải consensus",
    summary:
      "So sánh thuật toán bầu chọn Leader kiểu Bully và Quorum-Term trên cụm 5 node, tạo phân mảnh mạng 2|3 để phơi bày split-brain, và hiểu vì sao leader election thiếu consensus hoặc fencing không thể bảo đảm an toàn dữ liệu.",
    learningObjectives: [
      "Giải thích vì sao hệ thống phân tán cần Leader Election để tránh chạy trùng cron job, xung đột sở hữu shard hoặc ghi đè dữ liệu từ nhiều writer.",
      "Chứng minh cách thuật toán chọn ID cao nhất đơn thuần (như Bully không có quorum) bầu ra tới hai leader khi xảy ra phân mảnh mạng 2|3.",
      "Phân biệt Leader Election (chọn một coordinator duy nhất) với Distributed Consensus đầy đủ (đồng thuận trên một replicated state log có thứ tự).",
    ],
    theorySections: {
      "le-why-and-algorithms": {
        heading: "Vì sao cần Leader Election & Các thuật toán kinh điển",
        summary:
          "Chọn một coordinator hoạt động duy nhất giúp loại bỏ công việc trùng lặp và tuần tự hóa các quyết định điều phối giữa các peer.",
        body: "Nhiều phân hệ—như cluster scheduler, partition leader, bộ điều phối failover primary và singleton batch dispatcher—cần đúng một coordinator hoạt động tại một thời điểm. **Bully Election** kinh điển cho phép bất kỳ peer nào phát hiện leader chết thách thức các peer có ID cao hơn và tôn node còn sống có ID cao nhất lên làm leader. **Ring Election** luân chuyển ID ứng viên theo một vòng logic. **Quorum-Term Election** (dùng trong ZooKeeper Zab và Raft) yêu cầu ứng viên thu thập phiếu bầu từ đa số tuyệt đối (`floor(N/2) + 1`) trong một term logic tăng dần. Trong các buổi phỏng vấn System Design, hãy luôn kiểm tra xem workload chỉ cần một coordinator tạm thời (ephemeral) hay cần consensus có sao lưu bền vững.",
        keyPoints: [
          "Dùng Leader Election cho điều phối singleton (lập lịch cron, gán shard, quyền sở hữu controller) khi việc mất trạng thái tạm thời trên RAM là chấp nhận được.",
          "Tránh tự viết cơ chế bầu chọn ad-hoc chỉ dựa vào heartbeat thuần hoặc Bully broadcast ngây thơ; hãy dùng các coordinator có consensus hậu thuẫn (etcd, ZooKeeper, Consul).",
          "Khi tải cao hoặc phân mảnh bất đối xứng, hiện tượng leader đổi qua lại liên tục (flapping) có thể làm ngưng trệ lập lịch—hãy thêm jitter cho timer bầu chọn và thời gian cooldown.",
        ],
      },
      "le-not-consensus": {
        heading: "Vì sao Leader Election KHÔNG tương đương Consensus",
        summary:
          "Bầu chọn leader chỉ quyết định *ai* được quyền hành động, còn consensus đồng thuận về *những chuyển đổi trạng thái bền vững nào* đã được commit.",
        body: "Một sai lầm kiến trúc phổ biến là đánh đồng Leader Election với Distributed Consensus. Ngay cả khi một leader duy nhất đã được bầu hợp lệ, hai rủi ro lớn vẫn tồn tại: (1) **Stale-leader / ghi đè split-brain**—nếu leader cũ bị treo trong GC pause hoặc nằm ở nhánh thiểu số của phân mảnh trước khi kịp nhận ra term cao hơn, nó vẫn có thể gửi lệnh ghi tới database phía sau trừ khi có **fencing token** hoặc kiểm tra quorum commit; (2) **Trạng thái chưa được replicate**—bầu `node-4` lên thay sau khi `node-5` sập không tự động chuyển hàng đợi trong RAM hay các lệnh ghi chưa kịp đồng bộ của `node-5`. Các giao thức consensus đầy đủ (Raft, Paxos) gắn chặt bầu chọn leader với **tính an toàn commit của replicated log**.",
        keyPoints: [
          "Leader Election giải quyết tính duy nhất của coordinator (liveness/ownership), không giải quyết sự đồng nhất trạng thái đã replicate.",
          "Nếu thiếu kiểm tra majority quorum (`>= floor(N/2) + 1`), phân mảnh mạng 2|3 sẽ gây split-brain với hai leader cùng hoạt động.",
          "Trong production, leader phải kết hợp lease với fencing token theo epoch/term tăng đơn điệu tại tầng storage.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Cụm 5 node ở trạng thái chuẩn",
        "Tạo phân mảnh 2|3 dưới chế độ Bully",
        "Quan sát hiện tượng Split-Brain",
        "Áp đặt an toàn Quorum-Term",
      ],
      challengeTargetSummary:
        "Quan sát Split-Brain dưới chế độ Bully khi phân mảnh 2|3, sau đó chuyển sang Quorum-Term để chỉ còn 1 leader ở phía đa số.",
    },
    guidedSteps: {
      "le-step-1": {
        title: "Kiểm tra trạng thái chuẩn một Leader duy nhất",
        instruction:
          "Quan sát cụm 5 node (`node-1..node-5`) ở chế độ kết nối đầy đủ dưới chiến lược Bully.",
        recommendedAction:
          "Nhấn `Step` một lần và xác nhận `node-5` đang giữ quyền leader duy nhất.",
        observationPrompt:
          "Lưu ý rằng Zone A (2 node) và Zone B (3 node) cùng nằm trong một mạng thông suốt nên chỉ có `node-5` làm leader.",
      },
      "le-step-2": {
        title: "Tạo phân mảnh mạng 2|3 dưới chế độ Bully",
        instruction:
          "Nhấn `Inject 2|3 Partition` khi chế độ `Bully` đang bật để cô lập Zone A khỏi Zone B.",
        recommendedAction:
          "Nhấn `Inject 2|3 Partition` và theo dõi huy hiệu trạng thái cùng event log.",
        observationPrompt:
          "Zone A bầu `node-2` trong khi Zone B giữ `node-5`, kích hoạt cảnh báo đỏ SPLIT-BRAIN với 2 leader cùng hoạt động.",
      },
      "le-step-3": {
        title: "Chuyển sang bầu chọn Quorum-Term",
        instruction:
          "Giữ nguyên phân mảnh 2|3 đang bật và chuyển chiến lược sang `Quorum-Term (Majority >= 3)`.",
        recommendedAction:
          "Nhấn `Quorum-Term (Majority >= 3)` và kiểm tra sự khác biệt giữa Zone A và Zone B.",
        observationPrompt:
          "Zone A (2 node < 3) kẹt ở trạng thái candidate không có leader, còn Zone B (3 node >= 3) duy trì an toàn một majority leader duy nhất.",
      },
    },
    experiments: {
      "le-exp-bully-crash": {
        title: "Leader sập & Chiếm quyền theo độ ưu tiên",
        hypothesis:
          "Làm sập `node-5` ở chế độ Bully kết nối đầy đủ sẽ khiến `node-4` lên làm leader chỉ sau một vòng.",
        controlsToAdjust: ["Heal partition", "Chế độ Bully", "Crash node-5"],
        expectedObservation:
          "`node-4` lập tức trở thành leader; khi khôi phục `node-5`, nó giành lại quyền leader vì Bully ưu tiên ID cao nhất.",
        takeaway:
          "Việc chiếm quyền cứng nhắc theo ID cao nhất gây nhiễu đổi leader liên tục mỗi khi một node ID cao chập chờn tắt mở.",
      },
      "le-exp-majority-loss": {
        title: "Mất khả dụng Quorum khi gặp lỗi kép",
        hypothesis:
          "Ở chế độ Quorum-Term trong lúc phân mảnh 2|3, làm sập thêm một node ở Zone B sẽ kéo số node sống của Zone B xuống dưới 3 và làm dừng quyền leader trên toàn cụm.",
        controlsToAdjust: [
          "Quorum-Term",
          "Inject 2|3 Partition",
          "Crash node-5 trong Zone B",
        ],
        expectedObservation:
          "Số node sống trong Zone B giảm xuống còn 2 (< 3), nên không bên phân mảnh nào có thể bầu được leader.",
        takeaway:
          "Bầu chọn Quorum ưu tiên tính an toàn (không split-brain) hơn tính khả dụng khi số node kết nối ít hơn đa số.",
      },
    },
    failureScenarios: {
      "le-fail-split-brain": {
        title: "Split-Brain do phân mảnh mạng bất đối xứng",
        trigger:
          "Lỗi ACL của router hoặc sập switch tách Zone A (2 node) khỏi Zone B (3 node) mà hệ thống không áp đặt quorum.",
        impact:
          "Cả hai phía phân mảnh đều tôn một coordinator, gây chạy trùng cron job, cấp khóa xung đột hoặc ghi dữ liệu phân kỳ.",
        mitigation:
          "Bắt buộc đạt majority quorum (`>= floor(N/2) + 1`) khi bầu chọn và từ chối mọi lệnh ghi phía sau nếu thiếu fencing token của term hiện tại.",
      },
      "le-fail-flapping": {
        title: "Bão chiếm quyền từ Node ID cao bị chập chờn",
        trigger:
          "Node có ID cao nhất liên tục khởi động lại do OOM mỗi vài giây dưới thuật toán Bully.",
        impact:
          "Toàn cụm tiêu tốn tài nguyên vào việc bầu lại và khởi tạo lại trạng thái coordinator liên tục.",
        mitigation:
          "Tránh chiếm quyền cứng theo ID; dùng lease theo term (Raft/Zab) để leader khỏe mạnh hiện tại giữ quyền cho tới khi timeout hoặc sập thật sự.",
      },
    },
    challenge: {
      title: "Loại bỏ Split-Brain bằng Majority Quorum",
      prompt:
        "Chứng minh hiện tượng split-brain bằng cách tạo phân mảnh 2|3 ở chế độ Bully, sau đó chuyển sang Quorum-Term ngay khi đang phân mảnh để chỉ còn đúng 1 leader.",
      hints: [
        "Trước tiên nhấn `Inject 2|3 Partition` khi `Bully` đang được chọn để kích hoạt trạng thái `SPLIT-BRAIN`.",
        "Tiếp theo nhấn `Quorum-Term (Majority >= 3)` mà không hàn gắn phân mảnh.",
      ],
      successMessage:
        "Đã xác minh! Majority quorum đã ngăn nhóm thiểu số 2 node bầu ra một leader cạnh tranh.",
    },
    nodeExplanations: {
      "node-5": {
        label: "Coordinator của Zone B (node-5)",
        role: "Peer có mức ưu tiên cao nhất nằm trong nhánh đa số 3 node của Zone B.",
        healthyBehavior:
          "Nắm giữ quyền leader duy nhất ở Term 1 và gửi heartbeat coordinator định kỳ.",
        failureMode:
          "Nếu bị tách khỏi Zone A dưới chế độ Bully, `node-2` cũng tự tôn làm leader, gây ra split-brain.",
        tuningTip:
          "Không bao giờ tin vào mỗi trạng thái coordinator tại tầng storage; hãy truyền kèm fencing token theo term/epoch trên mọi lệnh ghi.",
      },
      "node-2": {
        label: "Peer của Zone A (node-2)",
        role: "Peer có mức ưu tiên cao nhất nằm trong nhánh thiểu số 2 node của Zone A.",
        healthyBehavior:
          "Giữ vai trò follower và tuân theo leader ở nhánh đa số Zone B.",
        failureMode:
          "Tự động thăng cấp thành leader thứ hai khi phân mảnh nếu thuật toán thiếu bước kiểm tra majority quorum.",
        tuningTip:
          "Khi bật Quorum-Term, Zone A (2 < 3) sẽ từ chối an toàn việc thăng cấp `node-2`.",
      },
    },
    quiz: {
      "le-q1": {
        conceptTag: "Election vs Consensus",
        question:
          "Vì sao Leader Election KHÔNG tương đương với Distributed Consensus đầy đủ?",
        options: {
          a: {
            text: "Leader Election chỉ chọn ra một coordinator; nó không replicate một state log có thứ tự hay đảm bảo các lệnh ghi đã commit còn nguyên vẹn sau failover.",
          },
          b: {
            text: "Leader Election luôn yêu cầu tối thiểu 100 node trong khi consensus chỉ cần 3 node.",
            whyWrong:
              "Cả hai thường vận hành trên các cụm số lẻ nhỏ như 3 hoặc 5 node.",
          },
          c: {
            text: "Leader Election mã hóa lưu lượng TLS còn consensus thì tắt TLS.",
            whyWrong:
              "Mã hóa tầng truyền tải độc lập hoàn toàn với giao thức điều phối và consensus.",
          },
          d: {
            text: "Leader Election tự động đảm bảo không bao giờ đọc dữ liệu cũ trên các async replica.",
            whyWrong:
              "Độ tươi của dữ liệu đọc đòi hỏi giao thức đọc quorum/linearizable, không phải chỉ chọn coordinator.",
          },
        },
        explanation:
          "Các thuật toán consensus như Raft kết hợp bầu chọn leader với an toàn replicated log và quy tắc commit đa số; bầu chọn đơn thuần chỉ chọn một leader tạm thời.",
      },
      "le-q2": {
        conceptTag: "Toán học Quorum",
        question:
          "Trong cụm 5 node bị tách thành 2 node và 3 node, cơ chế bầu chọn majority-quorum có thể tạo ra tối đa bao nhiêu leader?",
        options: {
          a: {
            text: "Tối đa 1 leader (chỉ ở phía đa số 3 node).",
          },
          b: {
            text: "2 leader—mỗi phía phân mảnh một leader.",
            whyWrong:
              "Phía 2 node không thể đạt majority quorum (floor(5/2) + 1 = 3).",
          },
          c: {
            text: "0 leader vì bất kỳ phân mảnh nào cũng vô hiệu hóa cả 5 node.",
            whyWrong:
              "Phía đa số 3 node vẫn giữ được quorum và tiếp tục khả dụng.",
          },
          d: {
            text: "5 leader để mỗi node tự xử lý request cục bộ.",
            whyWrong:
              "Ghi cục bộ kiểu multi-leader vi phạm tính độc quyền của mô hình single-leader.",
          },
        },
        explanation:
          "Vì hai tập đa số bất kỳ trong N node luôn phải giao nhau tại ít nhất một node, nên tối đa chỉ một thành phần phân mảnh có thể nắm >= 3 phiếu.",
      },
      "le-q3": {
        conceptTag: "Rủi ro thuật toán Bully",
        question:
          "Điều gì xảy ra nếu cụm 5 node chạy thuật toán Bully chọn ID cao nhất mà không kiểm tra quorum khi bị phân mảnh 2|3?",
        options: {
          a: {
            text: "Cả hai phía đều bầu node có ID cao nhất cục bộ (`node-2` và `node-5`), dẫn tới split-brain.",
          },
          b: {
            text: "Zone A tự động tắt card mạng của mình.",
            whyWrong:
              "Các node không thể phân biệt chắc chắn peer đã sập hay chỉ đang bị đứt mạng.",
          },
          c: {
            text: "Cụm tự động chuyển sang consistent hashing.",
            whyWrong:
              "Consistent hashing là cơ chế phân bổ dữ liệu, không phải cơ chế an toàn bầu chọn.",
          },
          d: {
            text: "Chỉ `node-1` mới có thể trở thành leader.",
            whyWrong:
              "Bully ưu tiên ID cao nhất có thể liên lạc được, không phải ID thấp nhất.",
          },
        },
        explanation:
          "Khi thiếu ngưỡng quorum, mỗi nhóm bị cô lập nhầm tưởng các peer không liên lạc được là đã chết và tự bầu leader cục bộ.",
      },
      "le-q4": {
        conceptTag: "Cụm số chẵn",
        question:
          "Vì sao các cụm điều phối production (etcd, ZooKeeper) ưu tiên 3 hoặc 5 node thay vì 4 node?",
        options: {
          a: {
            text: "Cả cụm 4 node và 5 node đều có quorum là 3, nên 4 node chỉ chịu được 1 lỗi (4-3=1)—khả năng chịu lỗi ngang với 3 node (3-2=1) nhưng chi phí cao hơn.",
          },
          b: {
            text: "TCP socket từ chối kết nối tới số lượng server chẵn.",
            whyWrong:
              "TCP không giới hạn số lượng server chẵn lẻ; ràng buộc nằm ở toán học giao tập quorum.",
          },
          c: {
            text: "Cụm 4 node không thể tính hàm băm.",
            whyWrong:
              "Việc băm không liên quan đến số lượng node chẵn hay lẻ trong cụm consensus.",
          },
          d: {
            text: "Cụm 5 node yêu cầu đủ 5/5 phiếu mới bầu được leader.",
            whyWrong:
              "Cụm 5 node chỉ cần 3/5 phiếu, chịu được 2 node lỗi.",
          },
        },
        explanation:
          "Với N=4, đa số là floor(4/2)+1 = 3, chỉ chịu được 4-3 = 1 lỗi—y hệt N=3 (đa số 2, chịu được 1 lỗi), trong khi lại tăng chi phí replicate và xác suất chia phiếu.",
      },
      "le-q5": {
        conceptTag: "Stale Leader",
        question:
          "Ngay cả khi bầu chọn có majority quorum, vì sao một leader cũ bị tạm dừng vẫn có thể làm hỏng dữ liệu ở database phía sau nếu thiếu fencing?",
        options: {
          a: {
            text: "Một đợt GC pause kéo dài hoặc trễ gói tin bất đối xứng có thể khiến leader cũ chưa biết có leader mới cho tới khi lệnh ghi trễ của nó chạm tới database.",
          },
          b: {
            text: "Database từ chối mọi lệnh ghi từ leader mới được bầu.",
            whyWrong:
              "Database chấp nhận lệnh ghi trừ khi được cấu hình kiểm tra epoch/fencing token tăng đơn điệu.",
          },
          c: {
            text: "Bầu chọn quorum sẽ xóa schema database mỗi khi đổi term.",
            whyWrong:
              "Bầu chọn chỉ tăng term và chọn leader.",
          },
          d: {
            text: "Đồng bộ giờ NTP đóng băng buffer TCP trong lúc bầu chọn.",
            whyWrong:
              "NTP không đóng băng buffer TCP của kernel hay đảm bảo tiến trình không bị GC pause.",
          },
        },
        explanation:
          "Việc tạm dừng tiến trình xảy ra sau khi leader kiểm tra đồng hồ lease cục bộ; fencing token tăng đơn điệu được kiểm tra tại tầng storage sẽ chặn các lệnh ghi muộn từ leader đã mất chức.",
      },
    },
    realWorldUseCases: [
      {
        system: "Kubernetes Controller Manager (bầu chọn `lease`)",
        scenario:
          "Chạy nhiều replica của `kube-controller-manager` trong cụm HA đồng thời dùng đối tượng Kubernetes Lease lưu trên etcd để chỉ một leader hoạt động chạy các vòng lặp reconciliation.",
        whyItFits:
          "Ngăn xung đột tạo/xóa Pod trùng lặp và vẫn đảm bảo failover dự phòng nóng trong vài giây nếu replica đang chạy bị sập.",
      },
      {
        system: "Apache Kafka Controller Election (KRaft / ZooKeeper)",
        scenario:
          "Bầu chọn một cluster controller duy nhất chịu trách nhiệm theo dõi trạng thái sống của broker và gán partition leader cho hàng nghìn topic partition.",
        whyItFits:
          "Tập trung hóa các chuyển đổi trạng thái metadata vào một controller có thẩm quyền duy nhất được bảo vệ bởi consensus quorum.",
      },
    ],
    tradeOffs: {
      pros: [
        "Loại bỏ thực thi trùng lặp các tác vụ điều phối singleton và đơn giản hóa việc điều phối lệnh ghi.",
        "Bầu chọn majority-quorum giữ an toàn trước split-brain dưới các phân mảnh mạng bất kỳ.",
      ],
      cons: [
        "Tạo ra khoảng gián đoạn khả dụng ngắn khi failover trong lúc chờ hết timeout và hoàn tất bỏ phiếu.",
        "Một coordinator duy nhất có thể trở thành nút cổ chai ở control plane nếu quá nhiều tác vụ data plane đi qua nó.",
      ],
      useWhen:
        "Bạn cần một controller hoạt động duy nhất cho lập lịch tác vụ, gán partition hoặc tuần tự hóa cập nhật metadata.",
      avoidWhen:
        "Các dịch vụ HTTP phi trạng thái có thể chạy active-active sau load balancer mà không cần một coordinator duy nhất.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Thêm leader election vào hai server sẽ giúp hệ thống chịu lỗi và nhất quán mạnh.",
        reality:
          "Với 2 node, majority quorum là 2—mất 1 node là mất khả dụng; nếu bỏ quorum thì tách mạng sẽ gây split-brain. Bạn cần >= 3 node cùng consensus/fencing.",
      },
      {
        misconception:
          "Một khi node thắng bầu chọn, nó chắc chắn là node duy nhất đang gửi request xuống tầng dưới.",
        reality:
          "Một leader vừa bị phế truất nhưng đang kẹt trong GC pause vẫn có thể còn các socket/request đang bay dở; cần có fencing token tại tầng storage để đảm bảo an toàn tuyệt đối.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô phỏng cụm cố định 5 node (`node-1..node-5`) với các bước hội tụ tức thời theo lượt và kết nối phân mảnh nhị phân (`connected` so với `split_2_3`).",
        "Chỉ mô hình hóa việc gán vai trò coordinator—không mô phỏng replicated WAL log hay storage fencing (được học ở Bài 66 và Bài 69).",
      ],
      limitations: [
        "Không mô hình hóa phân mảnh một phần bất đối xứng (nơi A thấy B, B thấy C nhưng A không thấy C) hoặc jitter RPC ở mức dưới mili-giây.",
        "Chế độ Bully đơn giản hóa hội tụ ngay trong một bước thay vì mô phỏng từng gói tin `ELECTION`/`OK`/`COORDINATOR`.",
      ],
      disclaimer:
        "Mô hình học tập minh họa split-brain so với an toàn quorum; các hệ thống production nên sử dụng coordinator Raft/Paxos đã kiểm chứng (etcd, ZooKeeper, Consul) thay vì tự viết code bầu chọn.",
    },
    keyTakeaways: [
      "Leader Election chỉ chọn một coordinator, còn Distributed Consensus đồng thuận trên một replicated log bền vững.",
      "Nếu thiếu majority quorum (`floor(N/2) + 1`), phân mảnh mạng sẽ gây ra split-brain với nhiều leader hoạt động cùng lúc.",
      "Cụm kích thước số lẻ (3, 5) tối đa hóa khả năng chịu lỗi trên mỗi node so với số chẵn (2, 4).",
    ],
    references: {
      "ref-garcia-molina-1982": {
        title: "Elections in a Distributed Computing System",
        note: "Bài báo nền tảng định nghĩa thuật toán bầu chọn Bully và Invitation cùng hành vi khi phân mảnh mạng.",
      },
      "ref-zk-recipes-election": {
        title: "Apache ZooKeeper Recipes and Solutions — Leader Election",
        note: "Mẫu thiết kế production dùng ephemeral sequential znode và watch để bầu chọn coordinator an toàn.",
      },
    },
  },

  // =========================================================================
  // 66. Raft Consensus
  // =========================================================================
  "t9-66-raft-consensus": {
    title: "Raft Consensus (Đồng thuận Raft)",
    subtitle:
      "Các term bầu chọn, timeout ngẫu nhiên, bỏ phiếu đa số, sao chép log và an toàn commit",
    summary:
      "Mô phỏng trọn vẹn cụm Raft 5 node: theo dõi các follower đua election timeout ngẫu nhiên, quan sát tình huống chia phiếu phục hồi ở term cao hơn, sao chép entry qua AppendEntries và kiểm chứng an toàn commit khi phân mảnh mạng 3|2.",
    learningObjectives: [
      "Theo dấu ba vai trò node của Raft (Follower, Candidate, Leader) và cách các Term tăng đơn điệu đóng vai trò đồng hồ logic.",
      "Giải thích cách election timeout ngẫu nhiên phá vỡ thế chia phiếu đối xứng mà không cần bộ điều phối bên ngoài.",
      "Kiểm chứng quy tắc sao chép log và an toàn commit của Raft—bao gồm lý do leader chỉ commit entry của term hiện tại sau khi đã sao chép tới đa số node.",
    ],
    theorySections: {
      "raft-terms-and-elections": {
        heading: "Term bầu chọn, Timeout ngẫu nhiên & Bỏ phiếu đa số",
        summary:
          "Raft tách bài toán đồng thuận thành Leader Election, Log Replication và Safety dựa trên các term logic tăng đơn điệu.",
        body: "Thời gian trong Raft được chia thành các **Term** đánh số (`1, 2, 3...`). Mọi node khởi đầu là **Follower** với election timeout ngẫu nhiên (ví dụ `180–320 ms`). Nếu follower không nhận được heartbeat `AppendEntries` từ leader hợp lệ trước khi hết timeout, nó tăng `currentTerm`, chuyển sang **Candidate**, tự bỏ phiếu cho mình và phát broadcast RPC `RequestVote`. Mỗi voter bỏ tối đa một phiếu trong một term (ai đến trước được trước) VÀ chỉ bỏ phiếu nếu log của candidate ít nhất là cập nhật ngang bằng log của voter (Election Restriction). Thu đủ `floor(N/2) + 1` phiếu (`3/5`) sẽ đưa candidate lên làm **Leader**. Nếu hai candidate chia phiếu (ví dụ mỗi bên 2 phiếu), không ai thắng; timeout ngẫu nhiên của họ sẽ hết hạn tại các thời điểm khác nhau ở term kế tiếp để phá thế cân bằng.",
        keyPoints: [
          "Tối đa một leader được bầu trong bất kỳ term nào vì mỗi voter chỉ bỏ tối đa một phiếu mỗi term và hai tập đa số luôn giao nhau.",
          "Nếu một candidate hoặc leader phát hiện bất kỳ peer nào có `currentTerm` cao hơn, nó lập tức hạ cấp về Follower.",
          "Election timeout ngẫu nhiên ngăn livelock kéo dài khi chia phiếu mà không cần đồng hồ vật lý đồng bộ.",
        ],
      },
      "raft-replication-and-safety": {
        heading: "Sao chép Log, An toàn Commit & Các tính năng Production được giản lược",
        summary:
          "Raft leader ghi lệnh của client vào log cục bộ, sao chép qua AppendEntries và chỉ đẩy commitIndex khi đa số node đã lưu entry của term hiện tại.",
        body: "Client chỉ gửi lệnh thay đổi dữ liệu tới **Leader**, node này nối `(index, term, command)` vào WAL log của mình và gửi RPC `AppendEntries` tới các follower. Follower kiểm tra `prevLogIndex` và `prevLogTerm` (tính chất Log Matching) rồi ghi đè mọi phần đuôi chưa commit bị xung đột từ leader cũ đã sập. Khi một **đa số** (`>= 3/5`) đã lưu bền vững một entry **thuộc `currentTerm` của leader**, leader đẩy `commitIndex` và áp dụng lên state machine. Quan trọng hơn, Raft không bao giờ commit entry từ *term cũ hơn* chỉ bằng cách đếm số bản sao—mà chỉ commit gián tiếp khi commit một entry của term hiện tại đứng sau chúng (quy tắc an toàn Hình 8 trong bài báo Raft). Điều này bảo đảm **Leader Completeness**: mọi leader tương lai chắc chắn chứa toàn bộ các entry đã commit.",
        keyPoints: [
          "Các entry chưa commit trên leader cũ bị cô lập sẽ bị ghi đè an toàn khi phân mảnh được nối lại và leader term cao hơn sao chép log của mình.",
          "Nhánh phân mảnh thiểu số (2/5 node) không bao giờ đạt quorum (`3`), giữ nguyên tính linearizability bằng cách từ chối ghi cho tới khi mạng nối lại.",
          "Mô phỏng học tập này chủ đích bỏ qua các cơ chế Raft production như nén log/snapshot (`InstallSnapshot`), đổi cấu hình thành viên động (`joint consensus`), `PreVote` và `ReadIndex`/lease read.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Chờ election timeout ngẫu nhiên",
        "Bầu chọn Leader ở Term 2",
        "Ghi & commit lệnh từ client",
        "Thử chia phiếu & phân mảnh 3|2",
      ],
      challengeTargetSummary:
        "Bầu chọn một Raft leader, commit ít nhất 2 log entry và quan sát hành vi khi phân mảnh 3|2.",
    },
    guidedSteps: {
      "raft-step-1": {
        title: "Quan sát Timeout ngẫu nhiên bầu ra Leader",
        instruction:
          "Nhấn `Play` (hoặc nhấn `Step` nhiều lần) cho tới khi một follower hết hạn election timer trước tiên và giành được >= 3/5 phiếu.",
        recommendedAction:
          "Nhấn `Play`, đợi ~300 ms thời gian ảo tới khi một node chuyển thành Leader rồi nhấn `Pause`.",
        observationPrompt:
          "Quan sát cách toàn bộ node tiến lên Term 2 và Leader mới reset thanh timeout của follower mỗi 50 ms bằng heartbeat AppendEntries.",
      },
      "raft-step-2": {
        title: "Sao chép & Commit các Log Entry",
        instruction:
          "Nhấn `Append Client Write` hai lần để thêm lệnh và sao chép chúng tới đa số node.",
        recommendedAction:
          "Nhấn `Append Client Write` hai lần và quan sát các huy hiệu xanh `#1 T2`, `#2 T2` trên các node.",
        observationPrompt:
          "Các entry chuyển xanh khi được sao chép trên >= 3/5 node và chỉ số `Commit #2` tiến lên.",
      },
      "raft-step-3": {
        title: "Thử nghiệm chia phiếu và phân mảnh 3|2",
        instruction:
          "Nhấn `Trigger Split Vote` và bước tiếp để xem timeout ngẫu nhiên phục hồi ở term sau; tiếp theo bật `Partition 3|2`.",
        recommendedAction:
          "Nhấn `Trigger Split Vote`, bước tới khi có leader thắng, sau đó nhấn `Partition 3|2` và thêm một lệnh ghi.",
        observationPrompt:
          "Phía đa số 3 node (`raft-1..3`) tiếp tục commit lệnh ghi trong khi phía thiểu số 2 node (`raft-4..5`) tụt lại phía sau cho tới khi nối mạng.",
      },
    },
    experiments: {
      "raft-exp-leader-crash": {
        title: "Leader sập & Bảo toàn Log",
        hypothesis:
          "Làm sập Raft leader hiện tại sau khi đã commit `#2` khiến 4 node còn lại bầu ra leader mới vẫn giữ nguyên `#1` và `#2`.",
        controlsToAdjust: [
          "Commit >= 2 entry",
          "Crash node Leader",
          "Play/Step 400 ms",
        ],
        expectedObservation:
          "Một trong các follower còn sống hết timeout, tăng term, thắng >= 3/4 phiếu còn lại (vì log của nó đã cập nhật) và bảo toàn `Commit #2`.",
        takeaway:
          "Quy tắc Election Restriction của Raft đảm bảo voter chỉ bầu các candidate đang nắm giữ toàn bộ entry đã commit.",
      },
      "raft-exp-partition-heal": {
        title: "Phân kỳ ở nhánh thiểu số & Hàn gắn phân mảnh",
        hypothesis:
          "Gửi lệnh ghi trong lúc phân mảnh `3|2` đẩy log phía đa số tiến lên trong khi bỏ lại phía thiểu số; khi nối mạng, phía thiểu số đồng bộ lại qua AppendEntries.",
        controlsToAdjust: [
          "Partition 3|2",
          "Append Client Write x2",
          "Heal 3|2 Partition",
          "Step 100 ms",
        ],
        expectedObservation:
          "Ngay khi nối lại mạng, `raft-4` và `raft-5` lập tức bắt kịp chỉ số log mới nhất và `commitIndex` của leader.",
        takeaway:
          "Follower trong Raft không tự ý bỏ phiếu lại về lịch sử cũ—log của leader là nguồn chân lý duy nhất khi hàn gắn phân mảnh.",
      },
    },
    failureScenarios: {
      "raft-fail-split-vote": {
        title: "Chia phiếu đối xứng (Symmetric Split Vote)",
        trigger:
          "Hai follower hết timeout cùng lúc và mỗi bên giành được 2/5 phiếu trong cùng một term.",
        impact:
          "Không candidate nào đạt đủ 3 phiếu; quá trình bầu chọn bị khựng trong một chu kỳ timeout (~180–320 ms).",
        mitigation:
          "Mỗi candidate rút một timeout ngẫu nhiên mới để một bên khởi động term kế tiếp sớm hơn và chiến thắng gọn gàng.",
      },
      "raft-fail-quorum-loss": {
        title: "Mất Majority Quorum (3 Node bị sập)",
        trigger:
          "Ba trong năm node Raft bị sập hoặc mất kết nối cùng một lúc.",
        impact:
          "2 node sống sót không thể bầu leader hay commit bất kỳ lệnh ghi mới nào (ưu tiên an toàn CP thay vì khả dụng).",
        mitigation:
          "Đặt các node trải rộng trên các miền lỗi độc lập (3 hoặc 5 AZ) và khôi phục node lỗi từ WAL lưu trữ bền vững.",
      },
    },
    challenge: {
      title: "Chứng minh Bầu chọn Raft & An toàn Commit Đa số",
      prompt:
        "Bầu một Raft leader ở Term >= 2, commit ít nhất 2 lệnh ghi từ client đã sao chép (`Commit #2`), và kiểm thử phân mảnh `3|2`.",
      hints: [
        "Nhấn `Play` (hoặc `Step`) cho tới khi một node chuyển sang trạng thái `LEADER`.",
        "Nhấn `Append Client Write` hai lần, sau đó nhấn `Partition 3|2`.",
      ],
      successMessage:
        "Đã xác minh Raft! Bầu chọn leader, sao chép AppendEntries và an toàn commit đa số đều thành công.",
    },
    nodeExplanations: {
      "raft-1": {
        label: "Node phía Đa số (raft-1)",
        role: "Peer đồng thuận nằm trong phân vùng đa số 3 node (`raft-1..3`).",
        healthyBehavior:
          "Bỏ phiếu tối đa một lần mỗi term, ghi thêm entry từ leader và đẩy `commitIndex` khi đa số đã sao chép.",
        failureMode:
          "Nếu timeout của nó nổ đồng thời với peer khác, sẽ gây chia phiếu tạm thời và được giải quyết ở term tiếp theo.",
        tuningTip:
          "Đảm bảo chu kỳ heartbeat (`50 ms`) nhỏ hơn nhiều lần so với election timeout tối thiểu (`180 ms`) để tránh bầu chọn giả.",
      },
      "raft-4": {
        label: "Node phía Thiểu số (raft-4)",
        role: "Peer đồng thuận bị đặt ở phía thiểu số 2 node khi bật `Partition 3|2`.",
        healthyBehavior:
          "Nhận heartbeat AppendEntries và sao chép đầy đủ mọi lệnh đã commit.",
        failureMode:
          "Khi bị phân mảnh, không thể thắng bầu chọn (tối đa 2 phiếu < 3) và bỏ lỡ các lệnh ghi mới cho tới khi kết nối lại.",
        tuningTip:
          "Trong production, bật `PreVote` để các node thiểu số bị cô lập không liên tục tăng `currentTerm` trước khi nhập lại cụm.",
      },
    },
    quiz: {
      "raft-q1": {
        conceptTag: "Timeout ngẫu nhiên",
        question:
          "Raft giải quyết tình trạng chia phiếu lặp đi lặp lại khi hai candidate cùng khởi xướng bầu chọn đồng thời bằng cách nào?",
        options: {
          a: {
            text: "Mỗi node rút một election timeout ngẫu nhiên nên ở term kế tiếp sẽ có một candidate hết hạn sớm hơn và gom đủ đa số trước khi các peer khác bắt đầu.",
          },
          b: {
            text: "Nó hỏi một node ZooKeeper tập trung bên ngoài để chọn người thắng.",
            whyWrong:
              "Raft hoàn toàn tự khép kín và không cần bộ điều phối bên ngoài.",
          },
          c: {
            text: "Cả hai candidate cùng làm leader song song rồi gộp các lệnh ghi xung đột sau.",
            whyWrong:
              "Raft cưỡng chế tối đa một leader mỗi term và thứ tự log linearizable.",
          },
          d: {
            text: "Nó hạ ngưỡng quorum từ đa số xuống còn 1 phiếu.",
            whyWrong:
              "Hạ quorum xuống dưới đa số phá vỡ tính an toàn và gây ra split-brain.",
          },
        },
        explanation:
          "Election timeout ngẫu nhiên biến hiện tượng hòa chia phiếu thành trạng thái thoáng qua và phá vỡ tính đối xứng theo xác suất chỉ trong một hoặc hai term.",
      },
      "raft-q2": {
        conceptTag: "An toàn Commit",
        question:
          "Khi nào một Raft leader được phép đánh dấu một log entry thuộc `currentTerm` của mình là đã commit?",
        options: {
          a: {
            text: "Khi entry đó đã được sao chép tới đa số node trong cụm (bao gồm cả chính leader).",
          },
          b: {
            text: "Ngay lập tức khi nhận gói tin TCP từ client trước khi kịp sao chép sang bất kỳ follower nào.",
            whyWrong:
              "Nếu leader sập ngay sau đó, leader mới sẽ thiếu entry này, gây mất dữ liệu đã commit.",
          },
          c: {
            text: "Chỉ sau khi 100% toàn bộ các node—kể cả node đang sập—xác nhận.",
            whyWrong:
              "Đòi hỏi 100% khả dụng sẽ làm tê liệt toàn cụm chỉ vì một node khởi động lại.",
          },
          d: {
            text: "Sau khi chờ một khoảng thời gian thực cố định 5 giây bất kể có xác nhận hay không.",
            whyWrong:
              "Thời gian đồng hồ thực không thể chứng minh việc sao chép đã hoàn tất trên mạng bất đồng bộ.",
          },
        },
        explanation:
          "Sao chép tới đa số đảm bảo mọi cuộc bầu chọn đa số trong tương lai đều giao với ít nhất một node đang lưu giữ entry đã commit.",
      },
      "raft-q3": {
        conceptTag: "Ràng buộc bầu chọn",
        question:
          "Vì sao một voter trong Raft từ chối `RequestVote` từ candidate có log kém cập nhật hơn log của chính voter đó?",
        options: {
          a: {
            text: "Để đảm bảo leader đắc cử đã có sẵn mọi entry đã commit trước đó mà không cần kéo ngược entry từ các follower về.",
          },
          b: {
            text: "Để ép tất cả node xóa sạch log sau mỗi lần bầu chọn.",
            whyWrong:
              "Raft bảo toàn phần đầu log đã commit qua các lần chuyển term.",
          },
          c: {
            text: "Để tối đa hóa băng thông mạng sử dụng trong lúc phân mảnh.",
            whyWrong:
              "Kiểm tra độ cập nhật thực tế giúp tránh việc truyền ngược log lãng phí.",
          },
          d: {
            text: "Vì Raft cấm leader ghi đè các entry chưa commit trên follower.",
            whyWrong:
              "Leader CÓ ghi đè phần đuôi chưa commit bị xung đột trên follower thông qua AppendEntries.",
          },
        },
        explanation:
          "Election Restriction của Raft bảo đảm tính chất Leader Completeness: các log entry chỉ chảy theo một chiều từ Leader -> Follower.",
      },
      "raft-q4": {
        conceptTag: "Term của Stale Leader",
        question:
          "Điều gì xảy ra nếu một leader Term 2 bị cô lập kết nối trở lại vào cụm vốn đã bầu ra leader mới ở Term 4?",
        options: {
          a: {
            text: "Node Term 2 thấy Term 4 trong một RPC/phản hồi, lập tức hạ cấp xuống Follower và ghi đè mọi phần đuôi chưa commit xung đột bằng log của leader Term 4.",
          },
          b: {
            text: "Leader Term 4 tự động từ chức để nhường cho leader Term 2 cũ hơn.",
            whyWrong: "Term cao hơn luôn thắng và thay thế term thấp hơn.",
          },
          c: {
            text: "Cả hai leader chia đôi không gian key vĩnh viễn.",
            whyWrong:
              "Raft duy trì một replicated log duy nhất cho mỗi nhóm đồng thuận.",
          },
          d: {
            text: "Leader Term 2 ép toàn bộ các entry đã commit ở Term 4 phải rollback.",
            whyWrong:
              "Các entry đã commit trong Raft là bền vững và không bao giờ bị rollback.",
          },
        },
        explanation:
          "Term cao hơn đóng vai trò epoch chặn (fencing epoch): bất kỳ peer nào thấy term cao hơn đều phải chuyển ngay về Follower.",
      },
      "raft-q5": {
        conceptTag: "Cơ chế Production được giản lược",
        question:
          "Cơ chế Raft production nào ngăn replicated append-only log phình to vô hạn trên đĩa?",
        options: {
          a: {
            text: "Log Compaction & Snapshotting (`InstallSnapshot` RPC), chụp lại trạng thái state-machine tới một index và loại bỏ các log entry cũ hơn.",
          },
          b: {
            text: "Xóa ngẫu nhiên các entry ở giữa log mỗi giờ.",
            whyWrong:
              "Xóa tùy tiện các log entry sẽ làm hỏng quá trình phát lại state machine.",
          },
          c: {
            text: "Chuyển sang phát UDP broadcast sau mỗi 1,000 lệnh ghi.",
            whyWrong:
              "Giao thức truyền tải không làm gọn dung lượng log trên đĩa.",
          },
          d: {
            text: "Đặt lại `commitIndex` về 0 vào mỗi nửa đêm.",
            whyWrong:
              "Đặt lại commitIndex sẽ làm lộ lại các index cũ hoặc chưa commit.",
          },
        },
        explanation:
          "Các bản triển khai production (etcd, CockroachDB, TiKV) định kỳ snapshot state machine và nén các phần đầu log cũ hơn bằng `InstallSnapshot`.",
      },
    },
    realWorldUseCases: [
      {
        system: "etcd (Hệ lưu trữ nền của Kubernetes)",
        scenario:
          "Lưu trữ trạng thái cụm, lịch trình pod, config map và leader lease trên một nhóm đồng thuận Raft 3 hoặc 5 node.",
        whyItFits:
          "Đòi hỏi thao tác ghi metadata linearizable và miễn nhiễm tuyệt đối với split-brain qua các sự cố control plane.",
      },
      {
        system: "CockroachDB & TiKV (Sao chép dải dữ liệu Multi-Raft)",
        scenario:
          "Chia bảng thành các dải key có thứ tự 64 MiB, trong đó mỗi dải chạy một nhóm Raft độc lập trên 3+ node lưu trữ.",
        whyItFits:
          "Kết hợp tính nhất quán serializable mạnh mẽ trên từng shard với thông lượng mở rộng ngang qua hàng nghìn nhóm Raft.",
      },
    ],
    tradeOffs: {
      pros: [
        "Cung cấp đồng thuận linearizable, an toàn trước split-brain với Leader Completeness chặt chẽ và thiết kế dễ hiểu.",
        "Chịu được tối đa `floor((N-1)/2)` node sập hoặc phân mảnh nhánh thiểu số mà không mất dữ liệu đã commit.",
      ],
      cons: [
        "Mỗi lệnh ghi tốn ít nhất 1 vòng RTT qua WAN/AZ tới đa số quorum, làm tăng độ trễ ghi khi trải rộng đa vùng.",
        "Mọi lệnh ghi đều đi qua một leader duy nhất trên mỗi nhóm Raft, giới hạn thông lượng ghi vào CPU/I/O của một leader trừ khi shard hóa (Multi-Raft).",
      ],
      useWhen:
        "Tính đúng đắn, điều phối linearizable, độ bền metadata hoặc sao chép dải key nhất quán mạnh là yêu cầu bắt buộc.",
      avoidWhen:
        "Workload telemetry khối lượng lớn, cache hoặc multi-region active-active kiểu AP nơi độ trễ quorum RTT xuyên AZ là không thể chấp nhận.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Raft đảm bảo zero downtime trong lúc leader gặp sự cố.",
        reality:
          "Trong thời gian leader sập và các election timeout đang chạy (hàng trăm ms tới vài giây), lệnh ghi tạm ngưng cho tới khi leader mới thắng đa số phiếu.",
      },
      {
        misconception:
          "Đọc cục bộ từ bộ nhớ của Raft leader luôn đảm bảo linearizable mà không cần kiểm tra peer.",
        reality:
          "Một leader cũ bị phân mảnh có thể không biết mình đã mất chức; đọc linearizable đòi hỏi xác nhận heartbeat quorum `ReadIndex` hoặc lease giới hạn thời gian chặt chẽ.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Sử dụng cụm cố định 5 node (`raft-1..raft-5`) với timeout ngẫu nhiên theo seed (`180–320 ms`) và nhịp heartbeat `50 ms`.",
        "Mô hình hóa hội tụ RPC đồng bộ theo từng lát cắt mô phỏng `50 ms` thay vì hàng đợi truyền gói tin qua WAN.",
      ],
      limitations: [
        "Chủ đích bỏ qua các tính năng Raft production: log compaction/snapshotting (`InstallSnapshot`), đổi thành viên động (`C_old,new` joint consensus), `PreVote` và `ReadIndex`/lease read.",
        "Giả định các node phục hồi sau sự cố giữ nguyên trạng thái term/log bền vững trên bộ nhớ mà không mô phỏng lỗi hỏng `fsync` trên đĩa.",
      ],
      disclaimer:
        "State machine Raft mô phỏng học tập giản lược để nắm vững bầu chọn, term và an toàn commit—không phải thư viện consensus dùng cho production.",
    },
    keyTakeaways: [
      "Raft bảo đảm an toàn thông qua Term tăng đơn điệu, timeout ngẫu nhiên, majority quorum và Leader Completeness.",
      "Leader Raft chỉ commit các entry thuộc `currentTerm` sau khi đã sao chép tới đa số (`>= floor(N/2) + 1`).",
      "Các hệ thống Raft production mở rộng giao thức lõi với `InstallSnapshot`, `PreVote`, `ReadIndex` và tái cấu hình thành viên động.",
    ],
    references: {
      "ref-raft-paper-2014": {
        title: "In Search of an Understandable Consensus Algorithm (Extended Version)",
        note: "Đặc tả Raft chuẩn trình bày bầu chọn leader, sao chép log AppendEntries, an toàn commit Hình 8 và snapshotting.",
      },
      "ref-raft-site": {
        title: "The Raft Consensus Algorithm Reference & Implementations",
        note: "Trang chính thức liên kết tới đặc tả TLA+ của Raft, luận án tiến sĩ và các bản triển khai production.",
      },
    },
  },

  // =========================================================================
  // 67. Heartbeat and Failure Detection
  // =========================================================================
  "t9-67-heartbeat-and-failure-detection": {
    title: "Heartbeat and Failure Detection (Nhịp tim & Phát hiện lỗi)",
    subtitle:
      "Phân biệt tạm dừng nghi ngờ với sự cố sập thật sự để tránh failover sớm sai lầm",
    summary:
      "Mô phỏng heartbeat định kỳ, đợt dừng Stop-The-World GC và điểm nghi ngờ Phi để thấy vì sao bộ phát hiện lỗi production tách biệt trạng thái SUSPECTED khỏi CONFIRMED_DEAD.",
    learningObjectives: [
      "Phân biệt nghi ngờ mềm (`SUSPECTED`) với loại bỏ cứng (`CONFIRMED_DEAD`) trong mạng bất đồng bộ.",
      "Giải thích cách Stop-The-World GC pause và jitter mạng WAN kích hoạt báo động giả khi timeout heartbeat đặt quá gắt.",
      "So sánh timeout nhị phân cố định với chỉ số nghi ngờ thích nghi như Phi Accrual Failure Detector.",
    ],
    theorySections: {
      "fd-flp-and-impossibility": {
        heading: "Vì sao không thể phát hiện lỗi hoàn hảo trong mạng bất đồng bộ",
        summary:
          "Từ bên ngoài, một peer im lặng trông giống hệt nhau dù nó đã sập hẳn, bị kẹt trong GC pause hay mất gói tin.",
        body: "Trong mạng bất đồng bộ với độ trễ thông điệp không giới hạn và các đợt tạm dừng lập lịch OS/GC khó lường, không bộ quan sát nào phân biệt chắc chắn 100% giữa tiến trình đã sập và tiến trình chạy chậm (**ngữ cảnh bất khả thi FLP**). Nếu bộ phát hiện tuyên bố node chết quá nhanh (`timeout quá gắt`), một đợt JVM/Go GC pause thoáng qua 350 ms sẽ kích hoạt tái cân bằng shard vô ích, cold-start cache hoặc failover gây split-brain. Ngược lại, chờ quá lâu (`60s+`) khiến node chết tiếp tục nhận traffic và kéo dài thời gian phục hồi. Các cụm production giải bài toán đánh đổi này bằng **nghi ngờ phân tầng**: `ALIVE -> SUSPECTED -> CONFIRMED_DEAD`.",
        keyPoints: [
          "`SUSPECTED` tạm dừng điều hướng công việc mới hoặc bật cảnh báo mà chưa phá bỏ trạng thái bền vững hay chia lại partition.",
          "`CONFIRMED_DEAD` chỉ kích hoạt sau khi im lặng kéo dài hoặc có đồng thuận quorum/gossip, cho phép thực hiện failover và fencing.",
          "Khi tải cao, trễ hàng đợi trên mạng hoặc bên nhận có thể làm chậm xử lý heartbeat—hãy tách luồng heartbeat của control plane khỏi hàng đợi dữ liệu đang bão hòa.",
        ],
      },
      "fd-phi-accrual": {
        heading: "Timeout cố định vs. Phi Accrual Failure Detection",
        summary:
          "Bộ phát hiện thích nghi xuất ra một điểm nghi ngờ liên tục (φ) được hiệu chỉnh theo phân phối khoảng thời gian đến của heartbeat thực tế.",
        body: "Thay vì một ngưỡng cắt mili-giây cứng nhắc, **Phi Accrual Failure Detector** (dùng trong Apache Cassandra và Akka Cluster) ghi nhận cửa sổ trượt các khoảng thời gian giữa những heartbeat gần nhất và tính `φ(t_now)`—một điểm xác suất liên tục đo mức độ bất thường của sự im lặng hiện tại so với jitter mạng gần đây. Khi mạng LAN mượt mà, `φ` vọt lên rất nhanh nếu sập thật; khi mạng xuyên AZ nhiễu jitter, phương sai lớn hơn giữ `φ` ở mức vừa phải cho tới khi có sự cố thật sự. Tầng ứng dụng từ đó phản ứng theo cấp độ (ví dụ: dừng retry đầu cơ ở `φ = 3`, đánh dấu `SUSPECTED` ở `φ = 4`, loại bỏ ở `φ = 8`).",
        keyPoints: [
          "Tách `SUSPECTED` (mềm) khỏi `CONFIRMED_DEAD` (cứng) giúp hấp thụ các đợt GC pause ngắn mà không gây bão tái cân bằng dây chuyền.",
          "Các bộ phát hiện dựa trên gossip (SWIM) kết hợp thăm dò trực tiếp với kiểm tra ping gián tiếp qua peer để tránh dương tính giả do lỗi một đường truyền đơn lẻ.",
          "Không bao giờ dùng riêng heartbeat mức tiến trình để chứng minh peer không thể ghi xuống storage—hãy kết hợp phát hiện lỗi với fencing/lease.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Quan sát các heartbeat khỏe mạnh",
        "Chèn đợt GC pause 350 ms",
        "Xác nhận phục hồi SUSPECTED -> ALIVE",
        "Làm sập worker -> CONFIRMED_DEAD",
      ],
      challengeTargetSummary:
        "Vượt qua đợt GC pause 350 ms qua trạng thái SUSPECTED -> ALIVE (0 lần xác nhận nhầm), sau đó xác nhận một vụ sập thật thành CONFIRMED_DEAD.",
    },
    guidedSteps: {
      "fd-step-1": {
        title: "Thiết lập đường nền Heartbeat khỏe mạnh",
        instruction:
          "Đảm bảo `Safe Timeouts (250/650 ms)` đang bật và nhấn `Play` trong khoảng ~300 ms.",
        recommendedAction:
          "Nhấn `Play` và quan sát các mẫu `heartbeat` xanh đến mỗi ~100 ms với `φ = 0`.",
        observationPrompt:
          "Jitter bình thường giữ thời gian im lặng thấp hơn nhiều so với ngưỡng nghi ngờ 250 ms.",
      },
      "fd-step-2": {
        title: "Vượt qua GC Pause 350 ms không bị loại bỏ nhầm",
        instruction:
          "Nhấn `Inject 350 ms GC Pause` khi đang chạy và theo dõi `worker-1` chuyển `ALIVE -> SUSPECTED -> ALIVE`.",
        recommendedAction:
          "Nhấn `Inject 350 ms GC Pause` và chờ ~500 ms thời gian ảo.",
        observationPrompt:
          "`worker-1` vào trạng thái `SUSPECTED` ở mốc 250 ms, nhưng kịp gửi lại heartbeat ở mốc 350 ms trước khi chạm `650 ms`, giữ False Confirmations ở `0`.",
      },
      "fd-step-3": {
        title: "Xác nhận một vụ sập tiến trình thật sự",
        instruction:
          "Nhấn `Crash Worker` và để thời gian im lặng vượt quá `650 ms` cho tới khi `CONFIRMED_DEAD` kích hoạt.",
        recommendedAction:
          "Nhấn `Crash Worker` và theo dõi chuỗi `ALIVE -> SUSPECTED -> CONFIRMED_DEAD`.",
        observationPrompt:
          "Chỉ số Confirmed Crashes tăng lên `1`, cho thấy khả năng phát hiện tin cậy khi sự im lặng kéo dài quá cửa sổ tạm dừng thoáng qua.",
      },
    },
    experiments: {
      "fd-exp-aggressive-false-positive": {
        title: "Loại bỏ nhầm dưới Timeout quá gắt",
        hypothesis:
          "Chuyển sang `Aggressive Timeouts (150/300 ms)` và chèn GC pause 350 ms sẽ gây ra một lần loại bỏ dương tính giả `CONFIRMED_DEAD` trên worker vẫn đang sống.",
        controlsToAdjust: [
          "Reset",
          "Chọn Aggressive Timeouts (150/300 ms)",
          "Inject 350 ms GC Pause",
          "Play",
        ],
        expectedObservation:
          "Tại mốc `300 ms`, `False Confirmations` tăng lên `1` ngay trước khi worker tỉnh lại ở mốc `350 ms`.",
        takeaway:
          "Đặt timeout xác nhận chết ngắn hơn các đợt GC/scheduler pause xấu nhất sẽ tự kích hoạt failover oan khi tải cao.",
      },
      "fd-exp-recovery-after-crash": {
        title: "Khởi động lại Worker & Reset Phi",
        hypothesis:
          "Khởi động lại một worker đang `CONFIRMED_DEAD` sẽ reset bộ đếm im lặng và đưa `φ` về `0.00` ngay khi heartbeat mới tới.",
        controlsToAdjust: [
          "Crash Worker tới khi CONFIRMED_DEAD",
          "Nhấn Restart Worker",
          "Step 200 ms",
        ],
        expectedObservation:
          "Trạng thái chuyển lại về `ALIVE` và `φ` rơi ngay xuống `0.00`.",
        takeaway:
          "Các node phục hồi nên đăng ký lại với một incarnation/epoch ID mới để các nghi ngờ gossip cũ không còn bám dai.",
      },
    },
    failureScenarios: {
      "fd-fail-gc-storm": {
        title: "Bão dương tính giả do GC Pause",
        trigger:
          "Áp lực cấp phát bộ nhớ lớn gây ra các đợt Stop-The-World GC pause 400 ms trên các worker JVM/Go trong khi timeout chết là 300 ms.",
        impact:
          "Cụm tuyên bố nhầm các worker khỏe mạnh đã chết, dồn tải sang các node còn lại và gây sập OOM dây chuyền.",
        mitigation:
          "Tách `SUSPECTED` khỏi `CONFIRMED_DEAD`, mở rộng timeout xác nhận vượt trên độ dài pause p99.9 và dùng thăm dò gossip gián tiếp (SWIM).",
      },
      "fd-fail-gray-failure": {
        title: "Lỗi xám (Heartbeat vẫn chạy trong khi luồng dữ liệu bị treo)",
        trigger:
          "Luồng heartbeat của worker vẫn sống trên một goroutine/thread riêng trong khi connection pool tới database bị deadlock.",
        impact:
          "Bộ phát hiện heartbeat liên tục báo `ALIVE`, che giấu một dịch vụ đang hỏng khỏi load balancer.",
        mitigation:
          "Kết hợp liveness probe với readiness check có kiểm tra sức khỏe các dependency trọng yếu và SLI độ trễ đuôi.",
      },
    },
    challenge: {
      title: "Tách biệt nghi ngờ thoáng qua khỏi sập thật sự",
      prompt:
        "Chứng minh phát hiện lỗi an toàn: kích hoạt một lần phục hồi `SUSPECTED -> ALIVE` trong đợt GC pause 350 ms (0 xác nhận nhầm), sau đó kích hoạt một lần `CONFIRMED_DEAD` thật qua `Crash Worker`.",
      hints: [
        "Giữ nguyên `Safe Timeouts (250/650 ms)` để mốc `350 ms` kích hoạt `SUSPECTED` mà không vượt quá `650 ms`.",
        "Sau khi `worker-1` phục hồi lại về `ALIVE`, nhấn `Crash Worker` và để `Play`/`Step` chạy qua mốc `650 ms`.",
      ],
      successMessage:
        "Đã xác minh! Các đợt tạm dừng thoáng qua được hấp thụ dưới dạng nghi ngờ mềm trong khi sự cố sập thật được xác nhận rõ ràng.",
    },
    nodeExplanations: {
      "worker-1": {
        label: "Worker được giám sát (worker-1)",
        role: "Tiến trình đích phát heartbeat định kỳ mỗi 100 ms, chịu tác động của jitter, GC pause hoặc sập tiến trình.",
        healthyBehavior:
          "Gửi heartbeat đều đặn giữ `φ` gần `0` và trạng thái `ALIVE`.",
        failureMode:
          "Ngừng gửi heartbeat tạm thời (GC pause) hoặc vĩnh viễn (sập tiến trình).",
        tuningTip:
          "Phát heartbeat từ một vòng lặp sức khỏe nhẹ, đồng thời xuất riêng các metric readiness để bắt lỗi xám (gray failure).",
      },
      detector: {
        label: "State Machine của Failure Detector",
        role: "Đánh giá thời gian im lặng và điểm nghi ngờ Phi dựa trên `suspicionThresholdMs` và `confirmDeadTimeoutMs`.",
        healthyBehavior:
          "Chuyển `ALIVE -> SUSPECTED` khi im lặng ngắn và tự hồi phục gọn nếu heartbeat quay lại.",
        failureMode:
          "Bắn `CONFIRMED_DEAD` quá sớm khi timeout được cấu hình ngắn hơn mức GC pause hoặc chập chờn WAN thực tế.",
        tuningTip:
          "Chỉnh `confirmDeadTimeoutMs` cao hơn cửa sổ pause + jitter p99.9 thực tế, hoặc dùng thăm dò gián tiếp SWIM.",
      },
    },
    quiz: {
      "fd-q1": {
        conceptTag: "Suspected vs Confirmed",
        question:
          "Vì sao các hệ thống phân tán như SWIM và Cassandra tách biệt `SUSPECTED` khỏi `CONFIRMED_DEAD`?",
        options: {
          a: {
            text: "Để tránh kích hoạt tái cân bằng shard hoặc failover tốn kém chỉ vì GC pause ngắn hay rớt gói thoáng qua, trong khi vẫn tạm dừng giao việc rủi ro một cách nhanh chóng.",
          },
          b: {
            text: "Vì TCP ngăn không cho gửi heartbeat nhiều hơn một lần mỗi phút.",
            whyWrong: "Heartbeat thường chạy mỗi 100 ms tới 1 giây.",
          },
          c: {
            text: "Để các node đã sập tự động hồi sinh mà không cần khởi động lại.",
            whyWrong:
              "Cửa sổ nghi ngờ hấp thụ các lần treo tạm thời; tiến trình đã sập vĩnh viễn vẫn cần khởi động lại hoặc failover.",
          },
          d: {
            text: "Để loại bỏ hoàn toàn nhu cầu dùng network timeout.",
            whyWrong:
              "Bản thân trạng thái nghi ngờ vẫn dựa trên các ngưỡng độ trễ/timeout.",
          },
        },
        explanation:
          "Nghi ngờ phân tầng cho các peer cơ hội chứng minh mình còn sống (hoặc trả lời thăm dò gián tiếp) trước khi hệ thống phải trả giá cho việc tái cấu hình cụm.",
      },
      "fd-q2": {
        conceptTag: "Phi Accrual",
        question:
          "Phi Accrual Failure Detector khác gì so với một timeout heartbeat nhị phân cố định?",
        options: {
          a: {
            text: "Nó xuất ra một điểm nghi ngờ liên tục (`φ`) tính từ phân phối lịch sử khoảng thời gian đến của heartbeat thay vì một ngưỡng cắt cứng nhắc.",
          },
          b: {
            text: "Nó thay thế heartbeat bằng bằng chứng mật mã zero-knowledge.",
            whyWrong:
              "Phi Accrual vẫn theo dõi heartbeat định kỳ; nó chỉ thay đổi mô hình tính điểm thống kê.",
          },
          c: {
            text: "Nó đảm bảo độ trễ phát hiện 0 ms với 0% dương tính giả.",
            whyWrong:
              "Không bộ phát hiện bất đồng bộ nào đạt được đồng thời độ trễ bằng 0 và không bao giờ báo nhầm.",
          },
          d: {
            text: "Nó đòi hỏi đồng hồ nguyên tử GPS đồng bộ trên từng microservice.",
            whyWrong:
              "Nó đo khoảng thời gian đến cục bộ trên bên nhận, không cần đồng bộ đồng hồ liên node.",
          },
        },
        explanation:
          "Phi Accrual thích nghi với biến thiên jitter mạng và cho phép các phân hệ khác nhau chọn ngưỡng hành động phù hợp với mức độ chấp nhận rủi ro.",
      },
      "fd-q3": {
        conceptTag: "GC Pause",
        question:
          "Giả sử `confirmDeadTimeoutMs = 300 ms` và một worker khỏe mạnh gặp đợt Stop-The-World GC pause kéo dài `350 ms`. Điều gì xảy ra?",
        options: {
          a: {
            text: "Bộ phát hiện bắn ra cảnh báo loại bỏ dương tính giả `CONFIRMED_DEAD` tại mốc 300 ms ngay trước khi worker chạy lại.",
          },
          b: {
            text: "Worker vẫn giữ trạng thái `ALIVE` với `φ = 0` xuyên suốt toàn bộ 350 ms tạm dừng.",
            whyWrong:
              "Worker bị tạm dừng không thể gửi heartbeat, nên thời gian im lặng tăng tới 350 ms.",
          },
          c: {
            text: "Bộ phát hiện tự động tăng `confirmDeadTimeoutMs` lên 10 giây trước khi hết 300 ms.",
            whyWrong: "Các ngưỡng cố định không tự co giãn giữa chừng.",
          },
          d: {
            text: "Đợt GC pause tự động hủy toàn bộ kết nối TCP của client trên load balancer.",
            whyWrong:
              "Việc loại bỏ nhầm xuất phát từ ngưỡng bộ phát hiện lỗi ngắn hơn thời gian pause.",
          },
        },
        explanation:
          "Xác nhận nhầm xảy ra bất cứ khi nào timeout loại bỏ cứng đặt chặt hơn phần đuôi pause + jitter thực tế xấu nhất.",
      },
      "fd-q4": {
        conceptTag: "Gray Failure",
        question:
          "\"Lỗi xám\" (gray failure) mà các nhịp ping heartbeat cơ bản thường bỏ sót là gì?",
        options: {
          a: {
            text: "Luồng heartbeat của một node vẫn trả lời `200 OK` trong khi đường xử lý request ứng dụng của nó (như DB pool hoặc disk I/O) bị kẹt hoặc rớt traffic.",
          },
          b: {
            text: "Một server có đèn LED trên vỏ máy chuyển màu xám thay vì màu xanh.",
            whyWrong:
              "Gray failure chỉ sự suy giảm một phần/bất đối xứng, không phải đèn LED vật lý.",
          },
          c: {
            text: "Một đợt rolling deployment có kế hoạch với 0 lỗi.",
            whyWrong:
              "Triển khai theo kế hoạch là chuyển đổi vòng đời bình thường.",
          },
          d: {
            text: "Sự cố mất điện toàn bộ trên cả một rack máy chủ.",
            whyWrong:
              "Mất điện hoàn toàn là lỗi fail-stop rõ ràng, rất dễ bị heartbeat bắt được.",
          },
        },
        explanation:
          "Chỉ kiểm tra các endpoint ping/heartbeat nông sẽ bỏ sót tình trạng treo từng phần hệ thống; hãy kết hợp liveness với readiness nhận biết dependency và giám sát SLI.",
      },
      "fd-q5": {
        conceptTag: "Thăm dò gián tiếp SWIM",
        question:
          "Giao thức SWIM giảm nghi ngờ giả gây ra bởi một đường truyền mạng nghẽn đơn lẻ giữa Node A và Node B bằng cách nào?",
        options: {
          a: {
            text: "Khi ping trực tiếp từ Node A tới B bị timeout, A nhờ `k` peer ngẫu nhiên gửi thăm dò `ping-req` gián tiếp tới B trước khi đánh dấu B là suspected.",
          },
          b: {
            text: "Node A phát broadcast toàn bộ snapshot database tới mọi peer mỗi 10 ms.",
            whyWrong:
              "SWIM chỉ gossip các cập nhật thành viên gọn nhẹ, không truyền toàn bộ snapshot.",
          },
          c: {
            text: "Node A tắt vĩnh viễn việc phát hiện lỗi ngay lần timeout đầu tiên.",
            whyWrong: "Tắt phát hiện sẽ giữ lại các node chết trong pool.",
          },
          d: {
            text: "Node A khởi động lại kernel của Node B qua SSH ngay lập tức.",
            whyWrong:
              "Thăm dò gián tiếp kiểm chứng khả năng kết nối mà không khởi động lại phá hoại.",
          },
        },
        explanation:
          "Thăm dò gián tiếp đi vòng qua các trục trặc đường truyền điểm-điểm bất đối xứng và yêu cầu sự xác chứng độc lập.",
      },
    },
    realWorldUseCases: [
      {
        system: "Apache Cassandra & Akka Cluster",
        scenario:
          "Sử dụng Phi Accrual Failure Detector trên các heartbeat gossip để các node chịu được JVM GC pause thoáng qua và jitter WAN mà không làm dao động quyền sở hữu ring.",
        whyItFits:
          "Ngưỡng `φ` liên tục tránh phải tinh chỉnh cứng các timeout mong manh dưới các điều kiện mạng cloud đa dạng.",
      },
      {
        system: "HashiCorp Serf / Consul (SWIM Gossip)",
        scenario:
          "Kết hợp thăm dò trực tiếp, thăm dò gián tiếp `ping-req` qua peer và một giai đoạn phản bác `Suspect` trước khi tuyên bố một thành viên cụm là `Dead`.",
        whyItFits:
          "Cho node bị nghi ngờ oan một khoảng thời gian ngắn để phát thông điệp bác bỏ `Alive` trước khi service discovery loại bỏ nó.",
      },
    ],
    tradeOffs: {
      pros: [
        "Nghi ngờ phân tầng (`ALIVE -> SUSPECTED -> CONFIRMED_DEAD`) cắt giảm mạnh tái cân bằng dương tính giả trong lúc GC pause và jitter thoáng qua.",
        "Điểm Phi thích nghi tự điều chỉnh theo mạng nhiễu mà không cần chỉnh tay từng đường kết nối.",
      ],
      cons: [
        "Cửa sổ xác nhận dài hơn làm chậm thời gian phát hiện sập thật và kéo dài thời gian phục hồi failover (RTO cao hơn).",
        "Lưu lượng gossip và heartbeat tiêu tốn băng thông nền và CPU ở quy mô cụm lớn (hàng nghìn node).",
      ],
      useWhen:
        "Thành viên cụm, service discovery hoặc nhóm đồng thuận cần phát hiện peer bị sập một cách tin cậy trên mạng không hoàn hảo.",
      avoidWhen:
        "Chỉ dựa vào các heartbeat nông để kết luận sức khỏe đầu-cuối mà không kiểm tra readiness/SLI hay storage fencing.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Nếu một heartbeat bị timeout sau 200 ms, tiến trình từ xa chắc chắn đã sập.",
        reality:
          "Nghẽn mạng, rớt gói, thiếu CPU hoặc GC pause có thể làm im bặt heartbeat tạm thời trong khi tiến trình vẫn sống.",
      },
      {
        misconception:
          "Đặt chu kỳ heartbeat và timeout nhỏ nhất có thể (ví dụ 10 ms) luôn tăng độ tin cậy.",
        reality:
          "Timeout quá gắt làm bùng nổ loại bỏ dương tính giả và có thể châm ngòi cho bão lỗi dây chuyền toàn cụm.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa một worker được giám sát duy nhất (nhịp heartbeat `100 ms`) với ngưỡng nghi ngờ và xác nhận chết tùy chỉnh cùng jitter xác định theo seed.",
        "Sử dụng phép xấp xỉ Phi tuyến tính (`silenceMs / (interval + 0.5 * jitter)`) thay vì tích phân CDF Gaussian/hàm mũ đầy đủ.",
      ],
      limitations: [
        "Không mô hình hóa phản bác gossip gián tiếp `ping-req` đa peer kiểu SWIM hay tách biệt deadlock của gray-failure.",
        "Giả định nhịp timer cục bộ tăng đơn điệu phía bộ quan sát mà không bị treo đồng hồ bên phía quan sát.",
      ],
      disclaimer:
        "Mô phỏng phát hiện lỗi phục vụ học tập; hãy kiểm chứng chu kỳ heartbeat dựa trên hồ sơ pause p99.9 thực tế và readiness probe phụ thuộc trong production.",
    },
    keyTakeaways: [
      "Tính bất đồng bộ khiến việc phát hiện lỗi hoàn hảo là bất khả thi—mỗi bộ phát hiện đều cân bằng giữa tốc độ phát hiện và tỷ lệ báo nhầm.",
      "Tách `SUSPECTED` khỏi `CONFIRMED_DEAD` hấp thụ các đợt GC pause và jitter gói tin thoáng qua mà không gây failover sớm.",
      "Kết hợp phát hiện lỗi với readiness check (cho lỗi xám) và fencing token (cho tiến trình chạy chậm/lỗi thời).",
    ],
    references: {
      "ref-phi-accrual-2004": {
        title: "The φ Accrual Failure Detector",
        note: "Giới thiệu mức độ nghi ngờ liên tục (`φ`) được tính từ lịch sử mẫu khoảng thời gian đến của heartbeat.",
      },
      "ref-chandra-toueg-1996": {
        title: "Unreliable Failure Detectors for Reliable Distributed Systems",
        note: "Hình thức hóa các tính chất đầy đủ (completeness) và chính xác (accuracy) của bộ phát hiện lỗi không tin cậy trong hệ thống bất đồng bộ.",
      },
    },
  },

  // =========================================================================
  // 68. Vector Clocks
  // =========================================================================
  "t9-68-vector-clocks": {
    title: "Vector Clocks (Đồng hồ Vector)",
    subtitle:
      "Nắm bắt lịch sử nhân quả và phát hiện xung đột đồng thời mà không cần đồng hồ vật lý đồng bộ",
    summary:
      "Kích hoạt các lệnh ghi cục bộ và thông điệp bất đồng bộ sai thứ tự trên cụm 3 replica để quan sát vector clock gộp giá trị max từng phần tử, chứng minh chuỗi happens-before và gắn cờ các cập nhật xung đột đồng thời.",
    learningObjectives: [
      "Áp dụng ba quy tắc cập nhật vector clock (tăng cục bộ, đính kèm khi gửi, lấy max từng phần tử + tăng khi nhận).",
      "Phân biệt chi phối nhân quả (`VC(A) -> VC(B)`) với các sự kiện xung đột đồng thời (`VC(A) || VC(B)`).",
      "Giải thích vì sao đồng hồ vật lý (NTP) và đồng hồ Lamport vô hướng tự thân không thể phát hiện chính xác tính đồng thời.",
    ],
    theorySections: {
      "vc-why-wall-clocks-fail": {
        heading:
          "Vì sao đồng hồ vật lý & Đồng hồ Lamport vô hướng là chưa đủ",
        summary:
          "Đồng hồ vật lý bị trôi giữa các máy, còn timestamp Lamport vô hướng không thể phân biệt nhân quả với đồng thời.",
        body: "Dựa vào timestamp đồng hồ vật lý (`Last-Write-Wins` qua `Date.now()` / NTP) để sắp thứ tự ghi giữa các replica phân tán rất nguy hiểm: độ lệch NTP chỉ vài chục mili-giây cũng có thể khiến một lệnh ghi *cũ hơn* về mặt nhân quả trên đồng hồ chạy nhanh ghi đè mất lệnh ghi *mới hơn* trên đồng hồ chạy chậm—làm mất dữ liệu âm thầm. **Đồng hồ Lamport** vô hướng khắc phục độ lệch đồng hồ (`A -> B` suy ra `L(A) < L(B)`), nhưng chiều ngược lại là **sai**: thấy `L(A) = 3` và `L(B) = 5` KHÔNG cho bạn biết `A` gây ra `B` hay `A` và `B` xảy ra đồng thời! **Vector Clocks** mở rộng thành một mảng `N` bộ đếm—mỗi node một vị trí—nhờ đó `VC(A) < VC(B)` **khi và chỉ khi** `A` xảy ra trước `B` về mặt nhân quả (`A -> B`).",
        keyPoints: [
          "Đồng hồ vật lý luôn bị trôi; dùng timestamp thô cho LWW sẽ âm thầm vứt bỏ các cập nhật đồng thời hoặc mới hơn về nhân quả.",
          "Vector clock nắm bắt chính xác thứ tự bán phần **happens-before**: `A -> B` khi và chỉ khi `∀i, VC(A)[i] <= VC(B)[i]` và `VC(A) != VC(B)`.",
          "Nếu không vector nào trội hơn (`VC(A)[i] > VC(B)[i]` ở vị trí `i` nào đó và `VC(A)[j] < VC(B)[j]` ở vị trí `j` nào đó), hai sự kiện là **đồng thời** (`A || B`).",
        ],
      },
      "vc-rules-and-scaling": {
        heading:
          "Quy tắc cập nhật, Phát hiện xung đột & Đánh đổi tăng trưởng Metadata",
        summary:
          "Vector clock phát hiện chính xác xung đột trong các hệ lưu trữ AP/không leader, đổi lại chi phí O(N) metadata vector cho mỗi writer.",
        body: "Mỗi replica `i` duy trì `VC[0..N-1]`: (1) Khi có **sự kiện cục bộ**, tăng `VC[i] += 1`; (2) Khi **gửi**, tăng `VC[i] += 1` và đính kèm `VC` vào thông điệp; (3) Khi **nhận** thông điệp `m`, gộp `VC[k] = max(VC[k], m.VC[k])` cho mọi `k`, sau đó tăng `VC[i] += 1`. Trong các hệ thống AP như Amazon Dynamo hay Riak, lưu vector clock kèm theo mỗi phiên bản đối tượng giúp database ghi đè an toàn các phiên bản cũ hơn về nhân quả đồng thời phơi bày **các bản sao đồng thời (concurrent siblings)** (`A || B`) để ứng dụng hoặc CRDT giải quyết. Điểm trừ lớn là tăng trưởng metadata: nếu dùng client ID thay vì replica ID giới hạn để đánh chỉ mục, vector sẽ phình to vô hạn và cần tỉa bớt hoặc dùng Dotted Version Vectors (DVVs).",
        keyPoints: [
          "Luôn gộp giá trị max theo từng phần tử trước khi tăng bộ đếm của chính bên nhận khi giao thông điệp.",
          "Các bản sao đồng thời (`A || B`) phơi bày xung đột ghi rõ ràng thay vì âm thầm ghi đè mất dữ liệu người dùng.",
          "Trong hệ thống có hàng triệu client ngắn hạn, hãy dùng Version Vector hoặc Dotted Version Vector đánh khóa theo server/replica thay vì theo từng client.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Kích hoạt ghi cục bộ trên Replica A & B",
        "Gửi & giao thông điệp đồng bộ bất đồng bộ",
        "Tạo các lệnh ghi đồng thời độc lập",
        "So sánh sự kiện theo quan hệ -> so với ||",
      ],
      challengeTargetSummary:
        "Tạo ra một thông điệp đã giao và hai sự kiện đồng thời, sau đó xác minh `|| (CONCURRENT CONFLICT)` trong bộ so sánh nhân quả.",
    },
    guidedSteps: {
      "vc-step-1": {
        title: "Xây dựng chuỗi nhân quả qua việc giao thông điệp",
        instruction:
          "Kích hoạt một sự kiện cục bộ trên Replica `A`, nhấn `Send -> B`, rồi giao thông điệp đang bay tới `B`.",
        recommendedAction:
          "Nhấn `+ Local Event` trên A, `Send -> B`, sau đó nhấn nút `Deliver A->B`.",
        observationPrompt:
          "Lưu ý `B` lấy max từng phần tử với vector của `A` rồi tăng ô B (`[2, 1, 0]`), trội hơn hoàn toàn các sự kiện trước đó của `A` (`->`).",
      },
      "vc-step-2": {
        title: "Tạo các lệnh ghi đồng thời phân kỳ",
        instruction:
          "Không gửi thêm thông điệp giữa `A` và `B`, nhấn `+ Local Event` trên `A` và `+ Local Event` trên `B` (hoặc nhấn `Load Concurrent Conflict Demo`).",
        recommendedAction:
          "Nhấn `+ Local Event` độc lập trên cả `A` và `B`.",
        observationPrompt:
          "Ô của `A` tăng trong khi ô của `B` tăng độc lập (ví dụ `[3,0,0]` so với `[2,2,0]`), làm tăng bộ đếm các cặp đồng thời.",
      },
      "vc-step-3": {
        title: "Kiểm tra so sánh Nhân quả vs. Đồng thời",
        instruction:
          "Chọn hai lệnh ghi độc lập trong các dropdown của Causal Order Comparator.",
        recommendedAction:
          "Chọn các sự kiện đồng thời trên `A` và `B` ở `Event 1` và `Event 2`.",
        observationPrompt:
          "Bộ so sánh gắn cờ `|| (CONCURRENT CONFLICT)` vì không vector nào trội hơn ở tất cả các vị trí.",
      },
    },
    experiments: {
      "vc-exp-out-of-order": {
        title: "Giao thông điệp sai thứ tự vẫn bảo toàn nhân quả",
        hypothesis:
          "Gửi hai thông điệp (`A -> C` và `B -> C`) rồi giao thông điệp thứ hai trước thông điệp thứ nhất vẫn bảo toàn đúng lịch sử nhân quả trên `C`.",
        controlsToAdjust: [
          "Reset",
          "Send A->C",
          "Local B",
          "Send B->C",
          "Giao B->C trước, rồi tới A->C",
        ],
        expectedObservation:
          "Phép `max` từng phần tử gộp cả hai lịch sử gọn gàng mà không làm mất các ô trước đó bất kể thứ tự đến qua mạng.",
        takeaway:
          "Vector clock dựa trên cực đại đơn điệu theo từng ô, giúp phép gộp nhân quả có tính kết hợp và giao hoán.",
      },
      "vc-exp-transitive": {
        title: "Nhân quả bắc cầu qua ba Replica (A → B → C)",
        hypothesis:
          "Nếu `A` gửi cho `B` và sau đó `B` gửi cho `C`, sự kiện gốc của `A` xảy ra trước sự kiện nhận của `C` (`happens-before`) dù `A` chưa từng nói chuyện trực tiếp với `C`.",
        controlsToAdjust: [
          "Reset",
          "Local A",
          "Send A->B & Deliver",
          "Send B->C & Deliver",
          "So sánh sự kiện đầu của A với sự kiện cuối của C",
        ],
        expectedObservation:
          "Bộ so sánh hiển thị `→ (happens-before)` vì vector của `C` đang giữ bộ đếm của `A` theo tính chất bắc cầu.",
        takeaway:
          "Tính bắc cầu (`A -> B` và `B -> C` suy ra `A -> C`) tự nhiên xuất hiện nhờ phép lan truyền max từng phần tử.",
      },
    },
    failureScenarios: {
      "vc-fail-lww-silent-loss": {
        title: "Ghi đè âm thầm dưới LWW dùng đồng hồ vật lý",
        trigger:
          "Đồng hồ NTP của Replica B chạy chậm hơn Replica A 50 ms; B ghi sau khi đã đọc mục của A nhưng lại mang timestamp vật lý nhỏ hơn.",
        impact:
          "Last-Write-Wins vứt bỏ âm thầm chỉnh sửa mới hơn về nhân quả của B, làm mất món hàng trong giỏ hoặc lưu quyền truy cập cũ.",
        mitigation:
          "Theo dõi nhân quả bằng Vector Clocks / Version Vectors để ghi mới hơn về nhân quả luôn thắng và các ghi đồng thời thực sự được đưa ra gộp.",
      },
      "vc-fail-vector-explosion": {
        title: "Vector phình to vô hạn do dùng Client ID ngắn hạn",
        trigger:
          "Hệ thống thêm một ô vector riêng cho mỗi mobile client ID thay vì theo storage replica ID.",
        impact:
          "Metadata đối tượng phình lên hàng kilobyte mỗi dòng, làm cạn kiệt bộ nhớ và băng thông mạng.",
        mitigation:
          "Đánh khóa version vector theo ID giới hạn của server/shard lưu trữ (và dùng Dotted Version Vectors) kết hợp dọn dẹp định kỳ các mục đã ngưng hoạt động.",
      },
    },
    challenge: {
      title: "Phát hiện xung đột đồng thời bằng Vector Clocks",
      prompt:
        "Chứng minh cả việc gộp thông điệp nhân quả lẫn phát hiện xung đột: đảm bảo có ít nhất một thông điệp đã được giao, tạo các sự kiện đồng thời và chọn một cặp đồng thời (`||`) trong bộ so sánh.",
      hints: [
        "Bạn có thể nhấn `Load Concurrent Conflict Demo` để tạo một đồng bộ đã giao cùng hai lệnh ghi offline đồng thời.",
        "Sau đó chọn lệnh ghi cuối của `A` và lệnh ghi cuối của `B` ở Event 1 / Event 2 để `|| (CONCURRENT CONFLICT)` xuất hiện.",
      ],
      successMessage:
        "Đã xác minh nhân quả! Bạn đã phân biệt được thứ tự happens-before bắc cầu với các cập nhật xung đột đồng thời.",
    },
    nodeExplanations: {
      A: {
        label: "Replica A",
        role: "Duy trì bộ đếm ở vị trí 0 (`[A, B, C]`), tăng ô 0 trên mỗi lệnh ghi cục bộ hoặc gửi thông điệp.",
        healthyBehavior:
          "Gộp vector từ peer đến một cách gọn gàng và phơi bày lịch sử nhân quả cho các luồng đọc phía sau.",
        failureMode:
          "Các lệnh ghi offline khi phân mảnh làm ô 0 tiến độc lập, tạo ra xung đột đồng thời với Replica B.",
        tuningTip:
          "Trả token ngữ cảnh vector clock mới nhất về cho client khi đọc để các lệnh ghi tiếp theo mang theo nguồn gốc nhân quả.",
      },
      B: {
        label: "Replica B",
        role: "Duy trì bộ đếm ở vị trí 1 (`[A, B, C]`), tăng ô 1 trên các sự kiện cục bộ và khi giao nhận thông điệp.",
        healthyBehavior:
          "Cập nhật `[max(a), max(b)+1, max(c)]` khi nhận các thông điệp bất đồng bộ từ A hoặc C.",
        failureMode:
          "Nếu ghi xảy ra trước khi nhận đồng bộ mới nhất của A, sẽ sinh ra các vector không so sánh được `[2,1,0] || [1,2,0]`.",
        tuningTip:
          "Giải quyết các bản sao đồng thời theo ngữ nghĩa nghiệp vụ (ví dụ hợp nhất tập hợp cho giỏ hàng / CRDT) thay vì loại bỏ LWW tùy tiện.",
      },
    },
    quiz: {
      "vc-q1": {
        conceptTag: "So sánh đồng thời",
        question:
          "Cho Sự kiện X có vector `[2, 1, 0]` và Sự kiện Y có vector `[1, 2, 0]`, quan hệ nhân quả của chúng là gì?",
        options: {
          a: {
            text: "Đồng thời (`X || Y`): không vector nào <= vector kia tại mọi tọa độ.",
          },
          b: {
            text: "X xảy ra trước Y vì `1 < 2` ở ô thứ hai.",
            whyWrong: "Ô 0 có `2 > 1`, nên X KHÔNG đi trước Y.",
          },
          c: {
            text: "Y xảy ra trước X vì chữ Y đứng sau trong bảng chữ cái.",
            whyWrong:
              "Nhãn sự kiện không liên quan gì tới sự trội hơn của vector.",
          },
          d: {
            text: "Bằng nhau (`X = Y`) vì tổng các phần tử đều bằng 3.",
            whyWrong:
              "Phép so sánh vector thực hiện theo từng tọa độ, không theo tổng phần tử.",
          },
        },
        explanation:
          "`X[0] > Y[0]` (`2 > 1`) trong khi `X[1] < Y[1]` (`1 < 2`), chứng tỏ không sự kiện nào biết đến sự kiện kia về mặt nhân quả.",
      },
      "vc-q2": {
        conceptTag: "Quy tắc gộp",
        question:
          "Replica B (`VC = [1, 2, 0]`) nhận một thông điệp từ Replica A mang `VC = [3, 1, 2]`. Vector clock mới của Replica B là gì?",
        options: {
          a: {
            text: "`[3, 3, 2]` — max từng phần tử `[3, 2, 2]` cộng thêm `+1` tại vị trí của chính B (index 1).",
          },
          b: {
            text: "`[4, 3, 2]` — cộng hai vector theo từng thành phần.",
            whyWrong:
              "Vector clock lấy `max` từng phần tử, không bao giờ cộng các ô của peer lại.",
          },
          c: {
            text: "`[3, 1, 2]` — ghi đè trực tiếp đồng hồ của B bằng đồng hồ của A.",
            whyWrong:
              "Ghi đè sẽ xóa mất sự kiện trước đó của B (`2 > 1`) và bỏ sót bước tăng khi nhận.",
          },
          d: {
            text: "`[3, 2, 2]` — max từng phần tử mà không tăng index của B.",
            whyWrong:
              "Bản thân sự kiện nhận thông điệp phải tăng index của chính bên nhận thêm 1.",
          },
        },
        explanation:
          "Lấy `max([1,2,0], [3,1,2]) = [3,2,2]` rồi tăng ô `1` của B thu được `[3,3,2]`.",
      },
      "vc-q3": {
        conceptTag: "Giới hạn của Lamport",
        question:
          "Vì sao Vector Clock phát hiện được sự kiện đồng thời còn đồng hồ Lamport vô hướng đơn lẻ thì không?",
        options: {
          a: {
            text: "Đồng hồ Lamport vô hướng chỉ đảm bảo `A -> B => L(A) < L(B)` nhưng không có chiều ngược lại; các nhánh không so sánh được bị ép phẳng lên dãy số vô hướng toàn phần.",
          },
          b: {
            text: "Đồng hồ Lamport chỉ hoạt động khi mọi node chạy trên cùng một nhân CPU.",
            whyWrong:
              "Đồng hồ Lamport chạy tốt trên các tiến trình phân tán; chúng chỉ mang bảo đảm yếu hơn vector clock.",
          },
          c: {
            text: "Vector clock đồng bộ bộ dao động phần cứng nguyên tử qua cáp quang.",
            whyWrong:
              "Vector clock thuần túy là bộ đếm logic không cần đồng bộ đồng hồ vật lý.",
          },
          d: {
            text: "Đồng hồ Lamport luôn đếm lùi khi có phân mảnh mạng.",
            whyWrong: "Đồng hồ Lamport luôn tăng đơn điệu.",
          },
        },
        explanation:
          "Vector clock cung cấp tính đẳng cấu hai chiều (`A -> B <=> VC(A) < VC(B)`), cho phép phát hiện xung đột chính xác.",
      },
      "vc-q4": {
        conceptTag: "Phình to Metadata",
        question:
          "Điều gì xảy ra nếu một API gắn một mục vector clock cho từng ID thiết bị client duy nhất thay vì theo ID các storage replica?",
        options: {
          a: {
            text: "Metadata vector tăng tuyến tính theo hàng triệu client (`O(clients)`), làm phình to lưu trữ và payload.",
          },
          b: {
            text: "Việc phát hiện nhân quả ngừng hoạt động với cụm 3 node.",
            whyWrong:
              "Toán học vẫn đúng, nhưng kích thước vector trở nên không thể vận hành nổi.",
          },
          c: {
            text: "Database tự động chuyển thành hệ lưu trữ Raft CP chặt chẽ.",
            whyWrong:
              "Cách đánh khóa metadata không biến nhất quán cuối kiểu AP thành Raft CP.",
          },
          d: {
            text: "Đồng hồ trình duyệt của mỗi client được đồng bộ chính xác tới 1 nano-giây.",
            whyWrong:
              "Vector logic không làm thay đổi độ chính xác đồng hồ vật lý.",
          },
        },
        explanation:
          "Đây là bài học nổi tiếng trong các bản triển khai Dynamo/Riak đời đầu, dẫn tới sự ra đời của Version Vector đánh khóa theo server và Dotted Version Vectors (DVVs).",
      },
      "vc-q5": {
        conceptTag: "Giải quyết Sibling",
        question:
          "Khi một hệ lưu trữ dùng vector clock phát hiện hai lệnh ghi đồng thời (`A || B`), hệ thống hoặc ứng dụng nên làm gì?",
        options: {
          a: {
            text: "Gộp các bản sao đồng thời bằng logic giải quyết xung đột theo miền nghiệp vụ (ví dụ CRDT hoặc hợp nhất giỏ hàng) rồi ghi lại một phiên bản mới trội hơn cả hai vector.",
          },
          b: {
            text: "Xóa vĩnh viễn toàn bộ key để không giá trị nào tồn tại.",
            whyWrong: "Xóa dữ liệu làm mất cả hai cập nhật hợp lệ.",
          },
          c: {
            text: "Tiếp tục trả về cả hai bản sao mãi mãi mà không bao giờ gộp vector.",
            whyWrong:
              "Bùng nổ sibling làm suy giảm tốc độ đọc; việc gộp sẽ ghi một bản kế nhiệm đã giải quyết trội hơn cả hai vector cha.",
          },
          d: {
            text: "Từ chối mọi lượt đọc tương lai trên tất cả các shard không liên quan.",
            whyWrong:
              "Xung đột chỉ giới hạn ở các phiên bản đồng thời của key cụ thể đó.",
          },
        },
        explanation:
          "Read-repair hoặc bước gộp ở ứng dụng tạo ra một phiên bản hậu duệ có vector clock trội hơn cả hai bản sao xung đột.",
      },
    },
    realWorldUseCases: [
      {
        system: "Amazon Dynamo & Riak KV",
        scenario:
          "Duy trì version vector / dotted version vector trên dữ liệu giỏ hàng và đối tượng người dùng qua các replica multi-master kiểu AP.",
        whyItFits:
          "Cho phép các lệnh ghi vẫn khả dụng khi phân mảnh mạng đồng thời gắn cờ chính xác các phiên bản đồng thời để gộp thay vì mất dữ liệu âm thầm do LWW.",
      },
      {
        system: "Voldemort & Conflict-Free Replicated Data Types (CRDTs)",
        scenario:
          "Kết hợp tóm tắt vector nhân quả với CRDT dựa trên trạng thái hoặc delta-state trên các edge node phân tán địa lý.",
        whyItFits:
          "Đảm bảo hội tụ cuối cùng không cần coordinator trung tâm trong khi vẫn theo dõi tính sẵn sàng nhân quả.",
      },
    ],
    tradeOffs: {
      pros: [
        "Phân biệt chính xác nguồn gốc nhân quả (`->`) với xung đột đồng thời thực sự (`||`) mà không phụ thuộc vào đồng hồ vật lý đồng bộ.",
        "Mang lại tính khả dụng ghi cao trong sao chép không leader/AP đồng thời ngăn ghi đè mất dữ liệu âm thầm.",
      ],
      cons: [
        "Đòi hỏi kích thước vector `O(N)` trên mỗi phiên bản đối tượng (với `N` là số replica/actor) và cần cơ chế dọn rác/tỉa bớt.",
        "Ứng dụng phải tự triển khai ngữ nghĩa gộp xung đột (CRDT hoặc đối soát sibling) khi xuất hiện `||`.",
      ],
      useWhen:
        "Xây dựng sao chép kiểu AP không leader, đa leader hoặc offline-first nơi xung đột ghi phải được phát hiện chính xác thay vì vứt bỏ âm thầm.",
      avoidWhen:
        "Một hệ lưu trữ single-leader hoặc Raft/Paxos linearizable đã tuần tự hóa toàn bộ lệnh ghi trên một log có thẩm quyền duy nhất.",
    },
    commonMisconceptions: [
      {
        misconception: "Vector clock tự động giải quyết xung đột ghi.",
        reality:
          "Vector clock chỉ *phát hiện* hai phiên bản có thứ tự nhân quả hay đồng thời; giải quyết các bản sao đồng thời vẫn cần CRDT hoặc logic gộp.",
      },
      {
        misconception:
          "Chỉ cần kiểm tra `VC(A)[0] < VC(B)[0]` là đủ kết luận A xảy ra trước B.",
        reality:
          "Bạn phải kiểm tra *mọi* chỉ mục (`∀i, VC(A)[i] <= VC(B)[i]` và `VC(A) != VC(B)`); nếu không, các sự kiện đồng thời sẽ trông như có thứ tự.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Cụm cố định 3 tiến trình (`A`, `B`, `C`) với các sự kiện cục bộ kích hoạt thủ công và giao thông điệp điểm-điểm.",
        "Giả định tập actor tĩnh (`N = 3`) nên số chiều vector không đổi giữa chừng.",
      ],
      limitations: [
        "Không mô phỏng Dotted Version Vectors (DVVs), dọn rác sibling hay tỉa thành viên động.",
        "Mô hình hóa nhân quả qua thông điệp tường minh thay vì luồng quorum read-repair.",
      ],
      disclaimer:
        "Môi trường thử nghiệm thứ tự nhân quả phục vụ học tập; các hệ lưu trữ AP production thường dùng Dotted Version Vectors phía server hoặc Hybrid Logical Clocks.",
    },
    keyTakeaways: [
      "Vector clock theo dõi bộ đếm logic từng node sao cho `A -> B` đúng khi và chỉ khi `VC(A) < VC(B)` trên mọi vị trí.",
      "Các vector không so sánh được (`A || B`) xác định các cập nhật đồng thời cần gộp theo ngữ nghĩa hoặc CRDT.",
      "Đánh khóa vector theo các storage replica có giới hạn (không theo client vô hạn) để tránh bùng nổ metadata.",
    ],
    references: {
      "ref-lamport-1978": {
        title: "Time, Clocks, and the Ordering of Events in a Distributed System",
        note: "Định nghĩa hình thức thứ tự bán phần happens-before (→) và đồng hồ logic vô hướng.",
      },
      "ref-dynamo-2007": {
        title: "Dynamo: Amazon's Highly Available Key-value Store",
        note: "Minh họa cách dùng vector clock thực tế để phát hiện xung đột giỏ hàng và bàn về việc tỉa kích thước vector.",
      },
    },
  },

  // =========================================================================
  // 69. Distributed Locks and Fencing Tokens
  // =========================================================================
  "t9-69-distributed-locks-and-fencing-tokens": {
    title: "Distributed Locks and Fencing Tokens (Khóa phân tán & Fencing Token)",
    subtitle:
      "Rủi ro hết hạn lease, client cũ bị GC pause và cơ chế fencing đơn điệu tại tầng storage",
    summary:
      "Mô phỏng một client giữ lock lease bị treo trong Stop-The-World GC vượt quá TTL, khiến client thứ hai giành được lock—và chứng minh vì sao chỉ có fencing token do storage kiểm tra mới ngăn được hỏng dữ liệu âm thầm.",
    learningObjectives: [
      "Phân biệt efficiency lock (tránh làm trùng việc) với correctness lock (ngăn hỏng dữ liệu đồng thời).",
      "Lần theo cách việc hết hạn lease cộng thêm Stop-The-World GC pause hoặc trễ gói tin tạo ra hai client cùng tin rằng mình đang giữ lock.",
      "Chứng minh cách các fencing token tăng đơn điệu được tầng storage xác thực giúp từ chối các lệnh ghi trễ từ bên giữ lock cũ.",
    ],
    theorySections: {
      "dl-leases-are-not-enough": {
        heading: "Vì sao chỉ dùng Lease Lock không đủ khi tiến trình bị tạm dừng",
        summary:
          "Kiểm tra đồng hồ lease cục bộ trước khi gửi lệnh ghi qua mạng vẫn để lại một khoảng race condition giữa lúc kiểm tra và lúc gói tin chạm tới storage.",
        body: "Khóa phân tán thường được triển khai bằng **lease** có giới hạn thời gian (TTL) để một client bị sập không giữ mutex mãi mãi. Tuy nhiên, lease giải quyết tính khả dụng (liveness) nhưng lại đánh đổi tính an toàn (safety) nếu chỉ dựa vào phía client: giả sử `client-a` lấy được lease 400 ms, kiểm tra đồng hồ cục bộ (`OK, còn hạn!`), rồi ngay lập tức dính một đợt Stop-The-World GC pause 450 ms (hoặc OS swap lịch / trễ TCP bất đối xứng) trước khi gói tin ghi rời đi. Trong lúc đó, dịch vụ khóa làm hết hạn lease của `client-a` ở mốc 400 ms và cấp khóa cho `client-b`. `client-b` ghi dữ liệu an toàn. Sau đó `client-a` tỉnh dậy mà không biết lease đã hết hạn và gửi lệnh ghi đang xếp hàng của mình, **ghi đè hỏng cập nhật của `client-b`**.",
        keyPoints: [
          "Dùng lock cho mục đích **hiệu năng (efficiency)** (tránh gửi trùng email/hóa đơn) khi thỉnh thoảng chạy trùng vẫn vô hại, hoặc thêm **fencing** cho mục đích **đúng đắn (correctness)**.",
          "Ngay cả khi dịch vụ khóa dùng Raft hay Redlock quorum, đợt tạm dừng của chính lock client lại xảy ra *bên ngoài* dịch vụ khóa.",
          "Tránh đặt TTL quá ngắn mà thiếu heartbeat gia hạn lease và kiểm tra token ở tầng lưu trữ phía sau.",
        ],
      },
      "dl-fencing-tokens": {
        heading: "Fencing Token tăng đơn điệu tại ranh giới Storage",
        summary:
          "Loại trừ lẫn nhau thực sự đòi hỏi chính tài nguyên dùng chung phải từ chối các lệnh ghi mang token lỗi thời.",
        body: "Để biến một lease thành **correctness lock**, dịch vụ khóa có consensus hậu thuẫn (như `zxid` của ZooKeeper hoặc `mod_revision` của etcd) trả về một **fencing token** tăng nghiêm ngặt mỗi lần cấp khóa (`#1`, `#2`, `#3`...). Client bắt buộc phải gửi kèm token này trong mọi lệnh ghi tới storage server. Storage server ghi nhớ `storageHighestToken` (`#2`) và từ chối nguyên tử bất kỳ request nào có token nhỏ hơn (`#1 < #2`). Khi `client-a` tỉnh dậy từ GC pause và gửi lệnh ghi cũ mang token `#1`, storage chặn gọn nó lại, bảo toàn nguyên vẹn công việc của `client-b`.",
        keyPoints: [
          "Fencing token đòi hỏi sự hợp tác từ storage/API (`WHERE last_fencing_token < :new_token`); một thao tác ghi đè S3/KV ngây thơ không có kiểm tra điều kiện sẽ không thể thực thi fencing.",
          "Khi tranh chấp cao hoặc áp lực GC lớn, các client lỗi thời bị từ chối phải xin lại lease mới và đọc lại trạng thái trước khi thử lại.",
          "Trong phỏng vấn System Design, hãy luôn hỏi: 'Tầng storage đích của bạn có thực thi optimistic compare-and-set hoặc fencing token đơn điệu không?'",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Client A nhận Lease + Token #1",
        "Client A dính GC pause 450 ms (hết hạn lease)",
        "Client B nhận Token #2 & ghi xuống storage",
        "Lệnh ghi cũ của Client A bị Fencing chặn lại",
      ],
      challengeTargetSummary:
        "Kích hoạt hết hạn lease qua GC pause trên client-a, để client-b ghi với Token #2 và xác minh Fencing chặn lệnh ghi cũ của client-a.",
    },
    guidedSteps: {
      "dl-step-1": {
        title: "Cấp Lock Lease #1 cho Client A",
        instruction:
          "Nhấn `Acquire Lock` trên `client-a` để nhận Fencing Token `#1`.",
        recommendedAction: "Nhấn `Acquire Lock` trong thẻ của `client-a`.",
        observationPrompt:
          "`Lease Owner` hiển thị `client-a` với TTL 400 ms và Token `#1`.",
      },
      "dl-step-2": {
        title: "Làm treo Client A trong GC Pause & Cho Client B ghi",
        instruction:
          "Nhấn `Inject GC Pause (450ms)` trên `client-a`, sau đó nhấn `Acquire Lock` và `Write Storage` trên `client-b`.",
        recommendedAction:
          "Tạm dừng `client-a`, rồi Acquire Lock + Write Storage trên `client-b` (`Token #2`).",
        observationPrompt:
          "Storage cập nhật thành `B:order-v2` với `Highest Seen Token: #2`.",
      },
      "dl-step-3": {
        title: "Xác minh Fencing chặn Client A lỗi thời",
        instruction:
          "Đảm bảo `Fencing: ON` đang bật và nhấn `Write Storage` trên `client-a`.",
        recommendedAction: "Nhấn `Write Storage` trên `client-a`.",
        observationPrompt:
          "Storage từ chối Token `#1 < #2`, tăng `Blocked Stale: 1` và giữ `Corruptions: 0`.",
      },
    },
    experiments: {
      "dl-exp-no-fencing": {
        title: "Hỏng dữ liệu âm thầm khi tắt Fencing",
        hypothesis:
          "Lặp lại y hệt kịch bản GC pause khi `Fencing: OFF` sẽ cho phép `client-a` lỗi thời (Token `#1`) ghi đè lên `client-b` (Token `#2`).",
        controlsToAdjust: [
          "Reset",
          "Chuyển Fencing: OFF",
          "Acquire A -> GC Pause A -> Acquire & Write B -> Write A",
        ],
        expectedObservation:
          "`Storage Value` bị lùi về `A:order-v1` và `Corruptions` nhảy lên `1`.",
        takeaway:
          "Khóa phân tán thiếu kiểm tra fencing hoặc CAS tại tầng storage chỉ mang tính khuyên nhủ (advisory).",
      },
      "dl-exp-mutual-exclusion-active": {
        title: "Lease đang còn hiệu lực ngăn việc chiếm khóa đồng thời",
        hypothesis:
          "Thử giành khóa trên `client-b` ngay sau khi `client-a` vừa lấy (trước khi hết hạn lease) sẽ bị từ chối.",
        controlsToAdjust: [
          "Reset",
          "Acquire Lock trên client-a",
          "Acquire Lock trên client-b ngay lập tức",
        ],
        expectedObservation:
          "Dịch vụ khóa từ chối `client-b` trong lúc lease 400 ms của `client-a` vẫn còn hiệu lực.",
        takeaway:
          "Tính loại trừ lẫn nhau của khóa chỉ giữ được chừng nào bên giữ khóa không bị tạm dừng vượt quá TTL của lease.",
      },
    },
    failureScenarios: {
      "dl-fail-gc-stale-write": {
        title: "GC Pause kéo dài vượt quá Lease TTL",
        trigger:
          "Bên giữ khóa `client-a` bị đóng băng trong GC hoặc kernel paging 450 ms trong khi lease TTL là 400 ms, và tầng storage bỏ qua kiểm tra token.",
        impact:
          "Hai client cùng thực thi bên trong vùng tranh chấp (critical section) song song, làm hỏng trạng thái tài khoản hoặc tệp dùng chung.",
        mitigation:
          "Cấp phát fencing token đơn điệu từ dịch vụ khóa có consensus và kiểm tra nguyên tử `token > lastToken` tại tầng storage.",
      },
      "dl-fail-clock-jump": {
        title: "Nhảy đồng hồ vật lý làm hết hạn sớm Lock trên Redis đơn lẻ",
        trigger:
          "Bước nhảy tiến của NTP hoặc di trú VM làm đồng hồ vật lý trên một lock server đơn lẻ nhảy vọt về phía trước.",
        impact:
          "Các lease hết hạn sớm hơn so với thời gian đơn điệu, làm tăng nguy cơ hai bên cùng lấy được khóa chồng lấn.",
        mitigation:
          "Dùng nguồn đồng hồ đơn điệu (`CLOCK_MONOTONIC`) cho TTL của lease và cưỡng chế fencing token ở tầng dưới.",
      },
    },
    challenge: {
      title: "Chặn bên giữ Lock lỗi thời bằng Fencing Token",
      prompt:
        "Mô phỏng tranh chấp ghi cũ (`client-a` lấy Token #1, bị GC pause, `client-b` lấy Token #2 và ghi) với Fencing ON để storage chặn `client-a`.",
      hints: [
        "Trình tự: `client-a Acquire` -> `client-a Inject GC Pause (450ms)` -> `client-b Acquire` -> `client-b Write Storage` -> `client-a Write Storage`.",
      ],
      successMessage:
        "Đã xác minh fencing! Các token đơn điệu đã ngăn client bị treo GC làm hỏng dữ liệu trên storage.",
    },
    nodeExplanations: {
      "client-a": {
        label: "Client A (Bên giữ khóa bị GC Pause)",
        role: "Worker nhận Token #1 và gặp một đợt Stop-The-World GC pause 450 ms vượt quá lease TTL 400 ms.",
        healthyBehavior:
          "Hoàn tất lệnh ghi và trả lease sớm trước khi TTL hết hạn.",
        failureMode:
          "Tỉnh dậy vẫn tin mình đang giữ lock và cố gửi lệnh ghi trễ mang Token #1 lỗi thời.",
        tuningTip:
          "Xem các kiểm tra lease cục bộ như gợi ý lạc quan; luôn đính kèm token đơn điệu vào mọi thao tác thay đổi dữ liệu xuống storage.",
      },
      storage: {
        label: "Storage Server có Fencing",
        role: "Kho dữ liệu có thẩm quyền lưu `storageHighestToken` và từ chối các lệnh ghi có token nhỏ hơn.",
        healthyBehavior:
          "Commit Token #2 từ `client-b` và từ chối Token #1 từ `client-a` khi fencing đang ON.",
        failureMode:
          "Khi fencing OFF, ghi đè mù quáng trạng thái mới hơn bằng dữ liệu cũ của `client-a`.",
        tuningTip:
          "Triển khai fencing qua SQL `UPDATE ... WHERE fencing_token < $1` hoặc compare-and-set có điều kiện của DynamoDB/etcd.",
      },
    },
    quiz: {
      "dl-q1": {
        conceptTag: "Mục đích của Fencing",
        question:
          "Vì sao một khóa phân tán dùng Raft/ZooKeeper VẪN có thể bị ghi đè dữ liệu cũ nếu tầng storage bỏ qua fencing token?",
        options: {
          a: {
            text: "Bên giữ lock có thể bị tạm dừng (như GC hoặc trễ mạng) SAU KHI đã kiểm tra lease và gửi lệnh ghi trễ sau khi lease hết hạn và client khác đã ghi.",
          },
          b: {
            text: "Raft quên các giá trị đã commit sau mỗi 100 ms.",
            whyWrong:
              "Raft bảo toàn các entry đã commit một cách tin cậy; rủi ro nằm ở client bị tạm dừng và ranh giới storage.",
          },
          c: {
            text: "Fencing token mã hóa gói tin TCP để chống hạ cấp TLS.",
            whyWrong:
              "Fencing token là số nguyên đơn điệu để sắp thứ tự ghi nhân quả, không phải khóa mã hóa.",
          },
          d: {
            text: "Storage server tự động tạm dừng mọi client trong lúc thu gom rác.",
            whyWrong:
              "Storage server không thể nhìn thấy các đợt tạm dừng runtime JVM/Go của client.",
          },
        },
        explanation:
          "Đồng thuận tại dịch vụ khóa không thể ngăn một client chậm đã nắm token cũ gửi đi một gói tin trễ sau đó; storage bắt buộc phải từ chối token cũ.",
      },
      "dl-q2": {
        conceptTag: "Efficiency vs Correctness",
        question:
          "Khi nào một lease lock nỗ lực tốt nhất đơn giản (không cần fencing chặt tại storage) là chấp nhận được?",
        options: {
          a: {
            text: "Các trường hợp chỉ tối ưu hiệu năng (efficiency) như tránh làm trùng việc làm nóng cache nền hoặc gửi trùng email báo cáo khi thỉnh thoảng trùng lặp vẫn an toàn hoặc idempotent.",
          },
          b: {
            text: "Ngăn trừ tiền hai lần về mặt tài chính trên bảng số dư cũ không có fencing.",
            whyWrong:
              "Các thay đổi đòi hỏi tính đúng đắn cao bắt buộc phải có fencing token, DB transaction hoặc idempotency key.",
          },
          c: {
            text: "Đảm bảo chọn primary linearizable mà không cần kiểm tra tại storage.",
            whyWrong:
              "Lease không có fencing có thể chồng lấn khi tiến trình bị tạm dừng.",
          },
          d: {
            text: "Thay thế hoàn toàn ACID transaction của database.",
            whyWrong:
              "Lease phân tán không cung cấp rollback nhiều dòng hay mức cô lập dữ liệu.",
          },
        },
        explanation:
          "Efficiency lock giúp tiết kiệm tài nguyên tính toán dư thừa ở luồng chuẩn; correctness lock đòi hỏi fencing token hoặc ghi có điều kiện tại tầng storage.",
      },
      "dl-q3": {
        conceptTag: "Token đơn điệu",
        question:
          "Fencing token PHẢI thỏa mãn tính chất nào để bảo vệ storage một cách an toàn?",
        options: {
          a: {
            text: "Tăng đơn điệu nghiêm ngặt qua từng lần cấp khóa (`1, 2, 3...`), được đảm bảo bởi dịch vụ khóa đồng thuận chịu lỗi.",
          },
          b: {
            text: "Chuỗi UUIDv4 ngẫu nhiên để storage không thể so sánh thứ tự.",
            whyWrong:
              "UUID ngẫu nhiên không có thứ tự toàn phần (`<`), nên storage không thể phân biệt lần cấp cũ với mới.",
          },
          c: {
            text: "Số nguyên giảm dần bắt đầu từ 100 về 0.",
            whyWrong:
              "Epoch tăng đơn điệu giúp storage chỉ cần lưu một biến số nguyên `highestSeenToken` đơn giản.",
          },
          d: {
            text: "Được sinh bởi đồng hồ cục bộ không đồng bộ của từng client.",
            whyWrong:
              "Đồng hồ client bị trôi và có thể tạo ra số lớn hơn trên các client lỗi thời.",
          },
        },
        explanation:
          "Chỉ bộ đếm tăng đơn điệu toàn cục do dịch vụ khóa đồng thuận cấp mới cho phép storage từ chối token lỗi thời bằng phép kiểm tra `token < highestSeenToken`.",
      },
      "dl-q4": {
        conceptTag: "Kiểm tra tại Storage",
        question:
          "Fencing thường được thực thi như thế nào trong cơ sở dữ liệu quan hệ hoặc object store?",
        options: {
          a: {
            text: "Cập nhật có điều kiện / compare-and-set như `WHERE fencing_token < :newToken` (hoặc điều kiện phiên bản như `If-Match`).",
          },
          b: {
            text: "Chỉ ghi token vào debug log của ứng dụng.",
            whyWrong:
              "Log chỉ mang tính thụ động; storage phải từ chối lệnh ghi một cách nguyên tử.",
          },
          c: {
            text: "Dùng cache DNS TTL trên phía client.",
            whyWrong: "Cache DNS không kiểm chứng thứ tự ghi.",
          },
          d: {
            text: "Tắt các WAL checkpoint.",
            whyWrong:
              "WAL checkpoint quản lý phục hồi sau sập, không liên quan tới fencing khóa phân tán.",
          },
        },
        explanation:
          "Storage phải kiểm chứng và cập nhật token cao nhất từng thấy một cách nguyên tử như một phần của thao tác ghi.",
      },
      "dl-q5": {
        conceptTag: "Phê bình Redlock",
        question:
          "Giả định nền tảng nào của Redlock đa node cho tính an toàn sẽ bị phá vỡ khi tiến trình bị tạm dừng lâu hoặc nhảy đồng hồ?",
        options: {
          a: {
            text: "Các giả định thời gian có chặn trên (thời gian tạm dừng tiến trình, độ trễ mạng và độ trôi đồng hồ đều nhỏ hơn thời hạn hiệu lực của lease).",
          },
          b: {
            text: "Dung lượng đĩa vô hạn trên các node Redis.",
            whyWrong:
              "Phê bình về thời gian nhắm vào giới hạn đồng hồ/tạm dừng, không phải dung lượng đĩa.",
          },
          c: {
            text: "Thực thi SQL join đồng bộ qua các key Redis.",
            whyWrong: "Redis không thực hiện SQL join.",
          },
          d: {
            text: "Không có lưu lượng mạng nào giữa client và Redis.",
            whyWrong: "Client giao tiếp với các node Redis qua TCP.",
          },
        },
        explanation:
          "Khi thiếu fencing token, bất kỳ lease nào phụ thuộc vào thời gian đều có thể bị phá vỡ bởi các đợt tạm dừng tiến trình hoặc nhảy đồng hồ khó lường.",
      },
    },
    realWorldUseCases: [
      {
        system: "Google Chubby (Sequencer Tokens)",
        scenario:
          "Cấp phát một sequencer token đơn điệu 64-bit theo mỗi lần lấy khóa để các server GFS/Bigtable từ chối các RPC bị trễ từ bên giữ khóa đang tạm dừng.",
        whyItFits:
          "Storage server thực thi fencing trực tiếp, bảo đảm loại trừ lẫn nhau ngay cả khi client bị treo lâu.",
      },
      {
        system: "etcd Leases + Transactions (`mod_revision`)",
        scenario:
          "Kết hợp etcd Lease với `Txn().If(Compare(CreateRevision))` hoặc fencing token `mod_revision` truyền xuống các worker phía sau.",
        whyItFits:
          "Kết hợp các revision đơn điệu được Raft bảo vệ với cơ chế tự dọn lease khi client sập.",
      },
    ],
    tradeOffs: {
      pros: [
        "Loại bỏ ghi đè âm thầm từ client lỗi thời ngay cả dưới các đợt GC pause và độ trễ mạng bất kỳ.",
        "Lease có giới hạn thời gian vẫn tự động phục hồi khi một bên giữ khóa bị sập vĩnh viễn.",
      ],
      cons: [
        "Đòi hỏi chỉnh sửa tầng storage/API phía sau để tiếp nhận, lưu trữ và xác thực fencing token đơn điệu.",
        "Phát sinh thêm round-trip đồng thuận khi lấy khóa và gia hạn so với optimistic CAS không dùng khóa.",
      ],
      useWhen:
        "Nhiều worker phân tán phải tuần tự hóa các thay đổi nhiều bước trên một tài nguyên dùng chung và tính đúng đắn không cho phép các writer ghi chồng lấn.",
      avoidWhen:
        "Một phép kiểm tra phiên bản lạc quan đơn giản trong database (`WHERE version = :expected`) hoặc state machine idempotent đã đủ mà không cần dịch vụ khóa riêng.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Dùng lệnh Redis `SET key value NX PX 5000` đảm bảo tại một thời điểm chỉ một worker ghi vào S3/DB.",
        reality:
          "Nếu Worker A bị treo 6 giây sau khi lấy khóa, Worker B sẽ lấy khóa mới ở giây thứ 5 và cả hai cùng ghi song song trừ khi tầng storage thực thi fencing/CAS.",
      },
      {
        misconception:
          "Thêm nhiều replica cho Redis/etcd sẽ xóa bỏ bài toán ghi đè cũ do GC pause.",
        reality:
          "Đợt tạm dừng xảy ra bên trong tiến trình client *sau khi* đã lấy khóa, nên vẫn bắt buộc phải có fencing ở phía storage.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa hai client cạnh tranh (`client-a`, `client-b`), một lock lease `400 ms` và bước kiểm tra token nguyên tử lý tưởng tại storage.",
        "GC pause được chèn như một bước nhảy thời gian xác định `450 ms` kích hoạt hết hạn lease.",
      ],
      limitations: [
        "Không mô hình hóa heartbeat gia hạn lease chạy nền (watchdog) hoặc deadlock thứ tự khóa phân tán nhiều key.",
        "Storage server ở đây là một node đơn lẻ thay vì được sao chép qua các shard Raft.",
      ],
      disclaimer:
        "Mô hình đồng thời phục vụ học tập; trong production, hãy luôn ghép khóa phân tán với fencing token thực thi tại storage hoặc optimistic compare-and-set.",
    },
    keyTakeaways: [
      "Chỉ riêng lease chỉ mang lại khả năng tự phục hồi khi sập (liveness), KHÔNG đảm bảo loại trừ lẫn nhau chặt chẽ qua các đợt GC pause hay trễ mạng.",
      "Fencing token đơn điệu được kiểm tra nguyên tử tại tầng storage sẽ chặn các lệnh ghi muộn từ bên giữ khóa lỗi thời.",
      "Phân biệt efficiency lock (giảm trùng lặp nỗ lực tốt nhất) với correctness lock (có fencing/CAS cưỡng chế).",
    ],
    references: {
      "ref-kleppmann-locks-2016": {
        title: "How to do distributed locking",
        note: "Bài phân tích kinh điển chứng minh lỗi ghi cũ do GC pause dưới lease lock và cách fencing token giải quyết triệt để.",
      },
      "ref-ddia-ch8": {
        title:
          "Designing Data-Intensive Applications — Chapter 8: The Trouble with Distributed Systems",
        note: "Trình bày về tạm dừng tiến trình, đồng hồ không tin cậy và fencing token trong khóa phân tán.",
      },
    },
  },

  // =========================================================================
  // 70. Bloom Filters
  // =========================================================================
  "t9-70-bloom-filters": {
    title: "Bloom Filters (Bộ lọc Bloom)",
    subtitle:
      "Kiểm tra thành viên tiết kiệm bộ nhớ, toán học dương tính giả và các giả định để không có âm tính giả",
    summary:
      "Chèn và truy vấn các key trên mảng bit tương tác dùng double hashing xác định, kích hoạt va chạm dương tính giả và điều chỉnh độ rộng bit (m) cùng số hàm băm (k) để chặn tỷ lệ lỗi.",
    learningObjectives: [
      "Giải thích cách Bloom filter đạt thời gian kiểm tra thành viên `O(k)` trong RAM cố định cực nhỏ bằng mảng bit và `k` hàm băm độc lập.",
      "Chứng minh dương tính giả khi các key không liên quan va chạm trên cùng các vị trí bit, và giải thích vì sao âm tính giả là bất khả thi dưới các giả định chuẩn.",
      "Phân tích cách `m` (số bit), `n` (số phần tử đã chèn) và `k` (số hàm băm) đánh đổi bộ nhớ lấy xác suất dương tính giả `(1 - e^(-kn/m))^k`.",
    ],
    theorySections: {
      "bf-mechanics": {
        heading:
          "Cách Bloom Filter hoạt động & Các giả định để Zero-False-Negative",
        summary:
          "Bật k bit đã băm khi chèn đảm bảo mọi key đã chèn đều khớp cả k bit về sau, còn key chưa thấy có thể bị trùng ngẫu nhiên.",
        body: "Một **Bloom filter** không lưu bản thân các key—chỉ lưu một mảng `m` bit khởi tạo bằng `0` và `k` hàm băm xác định (`h_1..h_k`). Chèn key `x` sẽ bật các bit `h_1(x) mod m ... h_k(x) mod m` thành `1`. Truy vấn `y` sẽ kiểm tra `k` vị trí bit đó: nếu **bất kỳ bit nào bằng `0`**, `y` **chắc chắn không có** trong tập (`100%` true negative). Nếu **cả `k` bit đều bằng `1`**, `y` **có thể** nằm trong tập—hoặc thực sự có mặt, hoặc là **dương tính giả (false positive)** do các bit chồng lấn từ những key khác đã chèn. Quan trọng nhất, bảo đảm **zero-false-negative** nổi tiếng CHỈ đúng dưới ba giả định: (1) key thực sự đã được chèn trước khi truy vấn, (2) các hàm băm là xác định và giống hệt nhau lúc chèn và lúc truy vấn, và (3) các bit không bao giờ bị xóa về `0` (Bloom filter chuẩn KHÔNG hỗ trợ thao tác xóa).",
        keyPoints: [
          "Gặp bit `0` -> **Chắc chắn KHÔNG có trong tập** (tiết kiệm lượt đọc đĩa/DB đắt đỏ).",
          "Cả `k` bit đều `1` -> **Có thể có trong tập** (kiểm chứng lại với SSTable/database).",
          "Bloom filter chuẩn cấm xóa vì tắt một bit có thể làm hỏng trạng thái thành viên của một key khác bị trùng bit—hãy dùng Counting Bloom Filter hoặc Cuckoo Filter nếu cần xóa.",
        ],
      },
      "bf-sizing-and-tradeoffs": {
        heading: "Tinh chỉnh độ rộng Bit (m), số hàm băm (k) & Định cỡ tối ưu",
        summary:
          "Quá ít bit sẽ làm bão hòa mảng toàn số 1; quá nhiều hàm băm vừa tốn CPU vừa làm bão hòa bit nhanh hơn.",
        body: "Xác suất dương tính giả lý thuyết sau khi chèn `n` phần tử phân biệt vào `m` bit với `k` hàm băm xấp xỉ `p ≈ (1 - e^(-kn/m))^k`. Để đạt tỷ lệ dương tính giả mục tiêu `p` (ví dụ `1%` = `0.01`), kích thước tối ưu cần `m ≈ -n * ln(p) / (ln 2)^2` (~`9.6 bit mỗi key` cho mức `1%` FP!) và số hàm băm tối ưu `k ≈ (m/n) * ln 2` (~`7` hàm băm). Lưu ý rằng tăng `k` vượt quá điểm tối ưu thực chất *làm tăng* dương tính giả vì mỗi lần chèn lại bật nhiều bit lên `1` hơn. Trong thực tế, **double hashing** (`h_i = (h1 + i * h2) mod m`) tính ra `k` chỉ mục chỉ từ hai hàm băm 32/64-bit với chi phí CPU không đáng kể.",
        keyPoints: [
          "~10 bit mỗi key cho tỷ lệ dương tính giả ~1% bất kể key là URL dài 20 byte hay chuỗi 1 KB!",
          "Khi `n` tăng lên mà `m` cố định quá nhỏ, tỷ lệ lấp đầy tiến gần 100% và bộ lọc bị thoái hóa thành trả về `true` cho mọi truy vấn.",
          "Trong phỏng vấn, hãy ghép Bloom filter với SSTable của LSM-tree (bỏ qua lượt tìm key không tồn tại) và phòng thủ cache penetration (từ chối các ID rác).",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Chèn key & xem các bit bật lên 1",
        "Quan sát True Negative (thấy bit 0)",
        "Kích hoạt va chạm False Positive",
        "Tăng m để giảm FP xuống dưới 15%",
      ],
      challengeTargetSummary:
        "Minh họa một va chạm False Positive, sau đó mở rộng độ rộng mảng bit m >= 48 với >= 4 key để FP lý thuyết < 15%.",
    },
    guidedSteps: {
      "bf-step-1": {
        title: "Chèn Key & Quan sát các vị trí Bit",
        instruction:
          "Chèn `user:alice` và `user:bob` trên mảng bit mặc định `m=24, k=3`.",
        recommendedAction:
          "Nhấn `Insert Key` cho `user:alice`, đổi ô nhập thành `user:bob` và nhấn `Insert Key`.",
        observationPrompt:
          "Lưu ý có tới `3` ô bit chuyển xanh (`1`) cho mỗi key và giữ nguyên trạng thái bật vĩnh viễn.",
      },
      "bf-step-2": {
        title: "Kích hoạt va chạm False Positive",
        instruction:
          "Nhấn `Demo False Positive Collision` trên `m=24` để chèn 6 key và dò cho tới khi một key chưa từng chèn đụng toàn bit `1`.",
        recommendedAction:
          "Nhấn `Demo False Positive Collision` và xem mục `FALSE POSITIVE` trong event log.",
        observationPrompt:
          "Cả `k=3` chỉ mục được dò đều đã bị bật thành `1` bởi 6 key trước đó dù key truy vấn chưa từng được chèn.",
      },
      "bf-step-3": {
        title: "Tinh chỉnh độ rộng Bit m để giảm Dương tính giả",
        instruction:
          "Nhấn `m=48` hoặc `m=64` để băm lại các key hiện có vào mảng bit lớn hơn và kiểm tra FP lý thuyết.",
        recommendedAction:
          "Nhấn `m=48` (hoặc `m=64`) và xác nhận Theoretical FP giảm xuống dưới 15%.",
        observationPrompt:
          "Tăng gấp đôi/gấp ba `m` làm giảm mạnh độ bão hòa bit, kéo xác suất dương tính giả xuống rõ rệt.",
      },
    },
    experiments: {
      "bf-exp-k-sweep": {
        title: "Ảnh hưởng của quá nhiều hàm băm (k=5 so với k=3 trên m=16)",
        hypothesis:
          "Trên mảng bit chật `m=16` với 6 key, tăng `k` từ `2` lên `5` làm tăng độ bão hòa bit và thực sự đẩy tỷ lệ dương tính giả lên cao hơn.",
        controlsToAdjust: [
          "Chèn 6 key",
          "Đặt m=16",
          "So sánh Theoretical FP giữa k=2 và k=5",
        ],
        expectedObservation:
          "Ở mức `k=5`, gần như mọi bit trong mảng 16-bit đều thành `1`, đẩy FP lý thuyết cao hơn mức `k=2`.",
        takeaway:
          "Thêm hàm băm không phải miễn phí—mỗi hàm băm dư thừa tiêu tốn quỹ bit và đẩy nhanh bão hòa.",
      },
      "bf-exp-zero-fn": {
        title: "Xác minh Zero False Negatives",
        hypothesis:
          "Truy vấn bất kỳ key nào đã chèn trước đó dưới mọi cấu hình `m` và `k` luôn báo `TRUE POSITIVE`.",
        controlsToAdjust: [
          "Chèn 'vip:key'",
          "Đổi cấu hình m hoặc k",
          "Truy vấn 'vip:key'",
        ],
        expectedObservation:
          "Mọi key đã chèn luôn khớp nhất quán toàn bộ `k` chỉ mục và không bao giờ báo âm tính.",
        takeaway:
          "Tính chất không có âm tính giả giữ vững tuyệt đối vì các bit chỉ được ghi nối thêm (`0 -> 1`) khi chèn.",
      },
    },
    failureScenarios: {
      "bf-fail-undersized": {
        title: "Bộ lọc bão hòa do ước lượng thiếu số lượng phần tử (n >> m)",
        trigger:
          "Đội kỹ thuật định cỡ Bloom filter cho 100k key, rồi chèn tới 5M key mà không mở rộng kích thước.",
        impact:
          "Mảng bit đầy gần 100% số 1; tỷ lệ dương tính giả tiến tới ~100%, đẩy mọi truy vấn âm tính xuống đĩa/DB như thường.",
        mitigation:
          "Định cỡ `m` theo số phần tử đỉnh cộng phần dư dự phòng (`~10 bit/key` cho 1% FP) hoặc dùng Scalable Bloom Filter nối thêm các lát cắt mới.",
      },
      "bf-fail-naive-delete": {
        title: "Hỏng tính chất Zero-FN do tắt bit khi xóa",
        trigger:
          "Lập trình viên tự triển khai `delete(key)` bằng cách lật `k` bit tương ứng về `0`.",
        impact:
          "Xóa nhầm các bit dùng chung với những key hợp lệ khác, gây ra **âm tính giả (false negative)** âm thầm (làm mất dữ liệu vẫn đang tồn tại!).",
        mitigation:
          "Không bao giờ xóa bit trong Bloom filter chuẩn; hãy dùng Counting Bloom Filter (bộ đếm 4-bit) hoặc Cuckoo Filter nếu cần thao tác xóa.",
      },
    },
    challenge: {
      title: "Quan sát va chạm & Tinh chỉnh kích thước Bloom Filter",
      prompt:
        "Minh họa một va chạm False Positive, sau đó cấu hình `m >= 48` với `>= 4` key đã chèn sao cho FP lý thuyết giảm xuống dưới 15%.",
      hints: [
        "Nhấn `Demo False Positive Collision` trước trên `m=24` hoặc `m=16`.",
        "Sau đó nhấn `m=48` hoặc `m=64` (các key đã chèn sẽ tự động được băm lại vào mảng bit lớn hơn).",
      ],
      successMessage:
        "Đã hiệu chỉnh xong Bloom filter! Bạn đã quan sát cả cơ chế va chạm lẫn cách tinh chỉnh tỷ lệ `m/n`.",
    },
    nodeExplanations: {
      "bit-array": {
        label: "Mảng Bit (m bit)",
        role: "Tập bit kích thước cố định gọn nhẹ lưu dấu vân tay tồn tại theo xác suất mà không lưu key gốc.",
        healthyBehavior:
          "Duy trì tỷ lệ lấp đầy quanh mức ~50% (tỷ lệ `ln 2`), giữ dương tính giả ở mức thấp.",
        failureMode:
          "Tiến gần 100% bit `1` sẽ gây va chạm liên tục và nhiều dương tính giả.",
        tuningTip:
          "Cấp phát ~9.6 bit cho mỗi phần tử dự kiến để đạt 1% dương tính giả, hoặc ~14.4 bit cho mức 0.1%.",
      },
      "double-hash": {
        label: "Double Hashing (k phép dò)",
        role: "Tính `k` chỉ mục bit `(fnv1a(key) + i * murmurMix(key)) % m` một cách xác định.",
        healthyBehavior:
          "Rải đều các bit trên `m` ô trong thời gian CPU `O(k)`.",
        failureMode:
          "Đặt `k` cao vượt xa `(m/n) * ln 2` gây lãng phí CPU và làm đầy mảng bit quá mức.",
        tuningTip:
          "Giữ `k ≈ 0.693 * (m / n)` làm tròn tới số nguyên gần nhất.",
      },
    },
    quiz: {
      "bf-q1": {
        conceptTag: "FP vs FN",
        question:
          "Một Bloom filter chuẩn đảm bảo điều gì khi phép truy vấn thành viên trả về `false` (có ít nhất một bit dò mang giá trị `0`)?",
        options: {
          a: {
            text: "Key đó 100% chắc chắn KHÔNG nằm trong tập hợp (không bao giờ có âm tính giả dưới các giả định chuẩn).",
          },
          b: {
            text: "Key đó vẫn có thể nằm trong tập hợp với xác suất `p`.",
            whyWrong:
              "Sự không chắc chắn chỉ áp dụng cho câu trả lời dương tính (dương tính giả), không áp dụng cho câu trả lời âm tính.",
          },
          c: {
            text: "Key đó đã bị xóa cách đây 5 phút.",
            whyWrong:
              "Bloom filter chuẩn không theo dõi thao tác xóa hay timestamp.",
          },
          d: {
            text: "Các hàm băm đã tạo ra lỗi tràn số học.",
            whyWrong: "Tìm thấy một bit `0` là hành vi true-negative bình thường.",
          },
        },
        explanation:
          "Vì chèn một key sẽ bật tất cả `k` bit của nó lên `1` và các bit không bao giờ bị xóa, mọi key có bất kỳ bit `0` nào chắc chắn chưa từng được chèn.",
      },
      "bf-q2": {
        conceptTag: "Rủi ro khi xóa",
        question:
          "Vì sao bạn KHÔNG thể xóa một key khỏi Bloom filter chuẩn bằng cách đặt lại `k` bit của nó về `0`?",
        options: {
          a: {
            text: "Những bit đó cũng có thể thuộc về các key khác đã chèn; xóa chúng đi sẽ gây ra âm tính giả cho những key vẫn còn tồn tại.",
          },
          b: {
            text: "Tập lệnh CPU không thể ghi giá trị `0` vào mảng bit trong RAM.",
            whyWrong:
              "Xóa bit rất đơn giản ở phần cứng; vấn đề nằm ở hiện tượng dùng chung bit của thuật toán.",
          },
          c: {
            text: "Xóa bit làm tăng tỷ lệ dương tính giả lên 100%.",
            whyWrong:
              "Xóa bit làm giảm số bit 1 (gây ra *âm tính* giả), không phải dương tính giả.",
          },
          d: {
            text: "Các hàm băm trở nên bất định khi bit bằng không.",
            whyWrong:
              "Hàm băm chỉ phụ thuộc vào key đầu vào, không phụ thuộc nội dung mảng.",
          },
        },
        explanation:
          "Va chạm bit đồng nghĩa nhiều key dùng chung chỉ mục; muốn xóa cần dùng Counting Bloom Filter, Cuckoo Filter hoặc xây lại bộ lọc (ví dụ khi nén LSM).",
      },
      "bf-q3": {
        conceptTag: "Giả định Zero-FN",
        question:
          "Giả định nào là BẮT BUỘC để tính chất zero-false-negative của Bloom filter được giữ vững?",
        options: {
          a: {
            text: "Các hàm băm xác định giống hệt nhau lúc chèn và truy vấn, không xóa bit tùy tiện, và key truy vấn thực sự đã được chèn.",
          },
          b: {
            text: "Kích thước mảng bit `m` phải lớn hơn bình phương của mọi số nguyên 64-bit.",
            whyWrong:
              "`m` tỷ lệ theo số lượng phần tử dự kiến `n`, không theo kích thước toàn không gian key.",
          },
          c: {
            text: "Các key phải được sắp xếp theo bảng chữ cái trước khi chèn.",
            whyWrong: "Bloom filter là cấu trúc băm không phụ thuộc thứ tự.",
          },
          d: {
            text: "Mỗi key được chèn chỉ được dài tối đa 8 byte.",
            whyWrong: "Hàm băm nhận các key có độ dài tùy ý.",
          },
        },
        explanation:
          "Đổi seed hàm băm giữa các lần khởi động lại hoặc xóa bit đều phá vỡ cam kết zero-false-negative.",
      },
      "bf-q4": {
        conceptTag: "Tinh chỉnh tham số",
        question:
          "Khi giữ nguyên `n` phần tử đã chèn và độ rộng mảng bit `m`, điều gì xảy ra nếu bạn cứ tăng số hàm băm `k` vượt xa mức `(m/n) * ln 2`?",
        options: {
          a: {
            text: "Mỗi lần chèn lật nhiều bit lên `1` hơn, làm bão hòa mảng nhanh hơn và *làm tăng* cả chi phí CPU lẫn xác suất dương tính giả.",
          },
          b: {
            text: "Dương tính giả giảm tuyến tính về 0.000%.",
            whyWrong:
              "Vượt qua `k` tối ưu, sự bão hòa làm tình trạng dương tính giả tệ hơn.",
          },
          c: {
            text: "Dung lượng bộ nhớ `m` tự động tăng gấp đôi.",
            whyWrong: "`m` và `k` là hai tham số độc lập.",
          },
          d: {
            text: "Các key đã chèn giờ có thể đọc lại nguyên văn từ mảng bit.",
            whyWrong: "Bloom filter không bao giờ lưu các key gốc.",
          },
        },
        explanation:
          "Đường cong dương tính giả có dạng chữ U theo `k`, đạt cực tiểu khi khoảng 50% số bit được bật (`k ≈ (m/n) ln 2`).",
      },
      "bf-q5": {
        conceptTag: "Ứng dụng thực tế",
        question:
          "Vì sao RocksDB và Cassandra đính kèm một Bloom filter cho mỗi SSTable trong bộ nhớ?",
        options: {
          a: {
            text: "Để bỏ qua việc đọc các tệp SSTable nguội từ SSD/đĩa khi một key truy vấn chắc chắn không tồn tại trong SSTable đó.",
          },
          b: {
            text: "Để thay thế hoàn toàn tệp SSTable sao cho không có dữ liệu nào phải ghi xuống đĩa.",
            whyWrong:
              "Bloom filter chỉ kiểm tra sự tồn tại của key; chúng không lưu giá trị.",
          },
          c: {
            text: "Để thực thi quét dải SQL `ORDER BY`.",
            whyWrong:
              "Bloom filter dựa trên băm không giữ thứ tự key cho range scan (dù prefix Bloom filter hỗ trợ các tiền tố giới hạn).",
          },
          d: {
            text: "Để bầu chọn Raft leader giữa các node lưu trữ.",
            whyWrong:
              "Đồng thuận không liên quan tới việc lọc thành viên của SSTable.",
          },
        },
        explanation:
          "Truy vấn điểm trong LSM-tree bình thường có thể phải kiểm tra rất nhiều SSTable; Bloom filter loại bỏ ~99% các lượt I/O đĩa vô ích cho key không tồn tại.",
      },
    },
    realWorldUseCases: [
      {
        system: "RocksDB / LevelDB / Apache Cassandra",
        scenario:
          "Lưu các Bloom filter ~10 bit/key bên trong phần footer/block cache của mỗi SSTable bất biến.",
        whyItFits:
          "SSTable là bất biến (nên không cần xóa từng phần tử trong tệp!) và các lượt đọc điểm bỏ qua được các SSTable không chứa key mà không tốn I/O SSD.",
      },
      {
        system: "CDN One-Hit-Wonder & Chống trùng URL của Web Crawler",
        scenario:
          "Akamai/CDN yêu cầu một key phải đi qua Bloom filter trước khi cache xuống đĩa, tránh hao mòn SSD vì các URL chỉ được gọi đúng 1 lần.",
        whyItFits:
          "Dùng lượng RAM cực nhỏ để lọc hàng tỷ key đuôi dài với zero false negatives.",
      },
    ],
    tradeOffs: {
      pros: [
        "Dấu chân bộ nhớ cực nhỏ (~10 bit/key cho mức 1% FP) không phụ thuộc độ dài byte của key hay value.",
        "Thao tác chèn và kiểm tra thành viên có thời gian hằng số xác định `O(k)` với zero false negatives.",
      ],
      cons: [
        "Không thể trả về giá trị đã lưu, liệt kê các key, hỗ trợ range scan hay xóa phần tử ở dạng chuẩn.",
        "Giá trị `m` cố định sẽ suy giảm về gần 100% dương tính giả nếu số lượng phần tử `n` vượt quá ước lượng ban đầu.",
      ],
      useWhen:
        "Bạn cần bộ lọc âm tính nhanh trong bộ nhớ trước khi thực hiện lượt đọc SSD đắt đỏ, RPC qua mạng hoặc chặn thăm dò xuyên cache (cache penetration).",
      avoidWhen:
        "Cần kiểm tra thành viên chính xác 0% dương tính giả, tần suất xóa phần tử cao mà không xây lại bộ lọc, hoặc workload chủ yếu là truy vấn dải.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Bloom filter có thể trả lời 'Chắc chắn Có' hoặc 'Có lẽ Không'.",
        reality:
          "Hoàn toàn ngược lại: Bloom filter trả về 'Chắc chắn Không' (true negative) hoặc 'Có lẽ Có' (có thể là false positive).",
      },
      {
        misconception:
          "Thêm nhiều hàm băm (`k=20`) luôn giúp Bloom filter chính xác hơn.",
        reality:
          "Vượt quá `k = (m/n) * ln 2` sẽ nhồi quá nhiều bit `1` vào mảng và làm tăng tỷ lệ dương tính giả.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Dùng double hashing xác định 32-bit FNV-1a + Murmur mix trên `m trong [8..128]` bit để quan sát trực quan.",
        "Giả định độ rộng bit `m` tĩnh cho mỗi lượt chạy (đổi cấu hình sẽ băm lại danh sách key đã chèn hiện tại).",
      ],
      limitations: [
        "Không triển khai Counting Bloom Filter, Ribbon filter hay Blocked/SIMD cache-line Bloom filter dùng trong RocksDB hiện đại.",
        "Các giá trị `m` nhỏ trong mô phỏng (16–64 bit) chủ đích làm xuất hiện va chạm nhanh để phục vụ quan sát học tập.",
      ],
      disclaimer:
        "Trình trực quan hóa Bloom filter phục vụ học tập; các engine production tinh chỉnh `10+` bit/key cho hàng triệu mục và xây lại bộ lọc trong quá trình compaction.",
    },
    keyTakeaways: [
      "Bloom filter đảm bảo không bao giờ âm tính giả (nếu bit không bị xóa và hàm băm khớp) đồng thời chặn ngưỡng dương tính giả qua tỷ lệ `m/n` và `k` tối ưu.",
      "~9.6 bit mỗi key mang lại tỷ lệ dương tính giả ~1% bất kể kích thước key gốc.",
      "SSTable bất biến kết hợp tự nhiên với Bloom filter vì phần tử không bao giờ bị xóa tại chỗ.",
    ],
    references: {
      "ref-bloom-1970": {
        title: "Space/Time Trade-offs in Hash Coding with Allowable Errors",
        note: "Bài báo gốc giới thiệu Bloom filter và chứng minh các cận xác suất dương tính giả.",
      },
      "ref-rocksdb-bloom": {
        title: "RocksDB Wiki — RocksDB Bloom Filter",
        note: "Trình bày chi tiết cách chọn số bit mỗi key thực tế, tối ưu cục bộ cache-line và tích hợp vào đường đọc SSTable.",
      },
    },
  },

  // =========================================================================
  // 71. LSM Trees and Compaction
  // =========================================================================
  "t9-71-lsm-trees-and-compaction": {
    title: "LSM Trees and Compaction (Cây LSM & Nén dữ liệu)",
    subtitle:
      "MemTable, SSTable bất biến, xóa bằng Tombstone, chiến lược Compaction và Write Amplification",
    summary:
      "Ghi và xóa key qua mô phỏng LSM-Tree tương tác: quan sát MemTable đã sắp xếp flush xuống các L0 SSTable bất biến, chạy Leveled vs Size-Tiered compaction và đo đạc Write vs Read Amplification.",
    learningObjectives: [
      "Theo dấu đường ghi (WAL -> MemTable có thứ tự -> flush thành L0 SSTable bất biến) và giải thích vì sao I/O tuần tự tăng tốc workload ghi nhiều.",
      "Giải thích vì sao thao tác xóa lại ghi thêm Tombstone thay vì tẩy xóa trực tiếp trên SSTable cũ.",
      "So sánh Leveled vs. Size-Tiered compaction qua Write Amplification, Read Amplification và Space Amplification (phỏng đoán RUM).",
    ],
    theorySections: {
      "lsm-write-and-read-paths": {
        heading: "MemTable, SSTable bất biến & Xóa bằng Tombstone",
        summary:
          "LSM-Tree biến các thao tác ghi đè ngẫu nhiên trên đĩa thành các đợt flush tuần tự từ bộ nhớ và các tệp bất biến đã sắp xếp.",
        body: "B-Tree truyền thống cập nhật các trang 4–16 KB tại chỗ trên đĩa, gây ra khuếch đại ghi ngẫu nhiên khi các key đến không theo thứ tự. **Log-Structured Merge-Tree (LSM-Tree)** hấp thụ lệnh ghi vào một WAL ghi nối thêm (để an toàn khi sập) và một cấu trúc có thứ tự trong RAM (**MemTable**, ví dụ SkipList hoặc Red-Black tree). Khi MemTable đầy dung lượng, nó đóng băng và flush tuần tự xuống đĩa thành một **L0 SSTable** (Sorted String Table) bất biến. Vì SSTable là bất biến, cập nhật một key có sẵn chỉ đơn giản là ghi một phiên bản mới hơn, còn **xóa** một key sẽ ghi một dấu **Tombstone**! Đường đọc kiểm tra MemTable đang chạy trước, rồi tới các L0 từ mới nhất tới cũ nhất (vì dải key ở L0 chồng lấn nhau), sau đó mới xuống các tầng sâu hơn L1/L2.",
        keyPoints: [
          "Các L0 SSTable sinh ra trực tiếp từ lượt flush MemTable nên nhiều tệp L0 có thể chứa các key chồng lấn nhau.",
          "Thao tác xóa chỉ thực sự giải phóng dung lượng đĩa sau này khi quá trình compaction gộp tombstone xuống tận các tầng cũ nhất.",
          "Nếu thiếu Bloom filter và compaction định kỳ, độ trễ đọc sẽ suy giảm nhanh khi các tệp L0 chưa gộp chồng chất.",
        ],
      },
      "lsm-compaction-amplification": {
        heading:
          "Chiến lược Compaction & Đánh đổi Khuếch đại Đọc–Ghi–Không gian",
        summary:
          "Compaction chạy nền gộp-sắp-xếp các SSTable để khôi phục tốc độ đọc và thu hồi không gian—đổi lại bằng Write Amplification.",
        body: "Vì các bản ghi đè và tombstone tích tụ qua các SSTable, tiến trình **compaction** chạy nền sẽ gộp-sắp-xếp các tệp lại với nhau, loại bỏ các phiên bản cũ bị che khuất và các tombstone đã hết hiệu lực. **Size-Tiered Compaction (STCS)** gộp lười các SSTable có kích thước tương đương, giữ **Write Amplification** thấp hơn (`physical bytes written / logical bytes written`) nhưng đánh đổi bằng **Space Amplification** tạm thời cao hơn (tới ~50% dung lượng dư) và nhiều tệp phải dò khi đọc hơn. **Leveled Compaction (LCS)** (mặc định của RocksDB/LevelDB) giới hạn mỗi tầng L1, L2, L3... theo tỷ lệ kích thước gấp 10 lần với dải key *không chồng lấn* trong từng tầng, giảm tối đa **Read Amplification** và dư thừa không gian nhưng phải ghi lại dữ liệu nhiều lần hơn (Write Amplification cao hơn, thường 10x–30x).",
        keyPoints: [
          "Write Amplification = `physicalBytesWritten / logicalBytesWritten` (tính cả WAL + MemTable flush + ghi lại khi compaction).",
          "Các đợt bùng nổ compaction có thể tranh chấp IOPS SSD và CPU với truy vấn của người dùng—các engine production giới hạn băng thông (rate-limit) cho compaction.",
          "Chọn LSM-Tree thay vì B-Tree cho workload time-series nạp cao, telemetry và KV ghi nhiều; chọn B-Tree khi cần độ trễ đọc điểm/dải thấp và ổn định.",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Đệm lệnh ghi trong RAM MemTable",
        "Tự động flush thành các L0 SSTable chồng lấn",
        "Compact các lượt L0 xuống L1",
        "Kiểm tra Write Amplification vs Read Amp",
      ],
      challengeTargetSummary:
        "Tạo nhiều L0 SSTable và chạy compaction xuống L1 đồng thời quan sát Write Amplification > 1x.",
    },
    guidedSteps: {
      "lsm-step-1": {
        title: "Làm đầy & Flush MemTable hai lần",
        instruction:
          "Nhấn `Write 4-Key Batch (Auto-Flush)` hai lần để đẩy hai L0 SSTable chồng lấn xuống đĩa.",
        recommendedAction: "Nhấn `Write 4-Key Batch (Auto-Flush)` hai lần.",
        observationPrompt:
          "Quan sát hai L0 SSTable (`SST-L0-1` và `SST-L0-2`) xuất hiện trên đĩa với các key trùng nhau (`k:alpha..k:delta`), và Read Amp Estimate tăng lên.",
      },
      "lsm-step-2": {
        title: "Ghi thêm một lệnh xóa Tombstone",
        instruction:
          "Nhấn `DELETE (Tombstone)` cho `user:42` hoặc `k:alpha` và quan sát trạng thái MemTable.",
        recommendedAction:
          "Nhập `k:alpha`, nhấn `DELETE (Tombstone)`, sau đó nhấn `Read Key`.",
        observationPrompt:
          "Lệnh đọc lập tức dừng lại tại `<TOMBSTONE>` mà không để giá trị `v1` cũ hơn hồi sinh.",
      },
      "lsm-step-3": {
        title: "Chạy Compaction & Kiểm tra Write Amplification",
        instruction:
          "Nhấn `Run Compaction` để gộp các L0 SSTable thành một L1 SSTable sạch sẽ.",
        recommendedAction:
          "Nhấn `Run Compaction` rồi kiểm tra Write Amplification và Read Amp Estimate.",
        observationPrompt:
          "Các mục trùng bị che khuất được thu gọn về chỉ các key còn sống trong `L1`, hạ Read Amp xuống đồng thời làm tăng `Physical Bytes Written` và `Write Amplification`.",
      },
    },
    experiments: {
      "lsm-exp-read-amp": {
        title: "Chồng chất L0 chưa nén vs. Đọc sau Compaction",
        hypothesis:
          "Flush 3 batch mà không compact sẽ đẩy Read Amp Estimate lên 3+ SSTable, trong khi chạy Leveled compaction kéo Read Amp tụt xuống.",
        controlsToAdjust: [
          "Reset",
          "Write 4-Key Batch x3",
          "Quan sát Read Amp",
          "Run Compaction",
        ],
        expectedObservation:
          "Trước khi compact, `SST-L0-1..3` tích tụ; compaction gộp chúng thành một lượt `L1` sạch duy nhất.",
        takeaway:
          "Khi compaction bị tụt lại phía sau tốc độ nạp cao (L0 stall), cả độ trễ đọc lẫn dung lượng đĩa đều xấu đi nhanh chóng.",
      },
      "lsm-exp-write-amp": {
        title: "Đo Write Amplification qua các lần ghi đè lặp lại",
        hypothesis:
          "Ghi đè lặp đi lặp lại cùng 4 key qua các lần flush và compaction sẽ đẩy `Write Amplification` lên cao hơn `2.0x`.",
        controlsToAdjust: [
          "Write 4-Key Batch x2",
          "Run Compaction",
          "Write 4-Key Batch",
          "Run Compaction",
        ],
        expectedObservation:
          "`Physical Bytes Written` vượt xa `Logical Bytes Written` do cộng dồn WAL + flush + ghi lại khi compaction.",
        takeaway:
          "Write amplification cao làm rút ngắn tuổi thọ hao mòn SSD và tiêu tốn băng thông đĩa khi compaction chạy nền nặng.",
      },
    },
    failureScenarios: {
      "lsm-fail-l0-stall": {
        title: "Tắc nghẽn ghi (Write Stall) do Compaction không kịp Ingest",
        trigger:
          "Đợt ghi dồn dập sinh ra các L0 SSTable nhanh hơn tốc độ các luồng compaction nền kịp gộp chúng xuống L1.",
        impact:
          "Số tệp L0 chạm ngưỡng stall; database siết tốc độ hoặc chặn luôn các lệnh ghi của client, đẩy vọt p99 latency.",
        mitigation:
          "Giám sát số byte đang chờ compact, cấp đủ dư địa NVMe IOPS, chỉnh `level0_slowdown_writes_trigger` hoặc chuyển các CF ghi nhiều sang Size-Tiered/FIFO compaction.",
      },
      "lsm-fail-tombstone-scan": {
        title: "Tích tụ Tombstone làm chậm Range Scan",
        trigger:
          "Workload kiểu hàng đợi chèn rồi xóa hàng triệu key tuần tự trước khi các tombstone kịp nén xuống tầng dưới cùng.",
        impact:
          "Các câu quét dải (`SELECT ... WHERE k > X LIMIT 10`) phải quét qua hàng nghìn tombstone, khiến độ trễ scan tăng vọt.",
        mitigation:
          "Tránh anti-pattern dùng bảng kiểu hàng đợi trên LSM-tree, hoặc chạy TTL/single-delete compaction định kỳ.",
      },
    },
    challenge: {
      title: "Compact các SSTable chồng lấn & Đo Write Amplification",
      prompt:
        "Tạo các L0 SSTable chồng lấn bằng `Write 4-Key Batch (Auto-Flush)` và chạy `Run Compaction` để tạo ra một L1 SSTable với `Write Amplification > 1.00x`.",
      hints: [
        "Nhấn `Write 4-Key Batch (Auto-Flush)` ít nhất hai lần để có `>= 2` L0 SSTable.",
        "Sau đó nhấn `Run Compaction`.",
      ],
      successMessage:
        "Đã xác minh compaction! Bạn đã quan sát quá trình flush MemTable, gộp-sắp-xếp L0 -> L1 và khuếch đại ghi vật lý.",
    },
    nodeExplanations: {
      memtable: {
        label: "RAM MemTable",
        role: "Bộ đệm ghi có thứ tự trong bộ nhớ (`capacity = 4` ở đây) hấp thụ tuần tự các lệnh ghi put và xóa tombstone.",
        healthyBehavior:
          "Flush mượt mà xuống thành L0 SSTable mỗi khi đầy dung lượng.",
        failureMode:
          "Làm nghẽn lệnh ghi của client nếu các MemTable bất biến dồn ứ chờ đĩa compact chậm.",
        tuningTip:
          "MemTable lớn hơn hấp thụ được nhiều lần ghi đè trong RAM trước khi flush, giảm write amplification nhưng đổi lại thời gian phục hồi WAL lâu hơn.",
      },
      sstables: {
        label: "SSTable bất biến (L0/L1/L2)",
        role: "Các tệp đã sắp xếp trên đĩa được tạo ra bởi quá trình flush và gộp compaction nền.",
        healthyBehavior:
          "Các tầng L1+ giữ được dải key không chồng lấn và gọn gàng, giúp đọc điểm/dải nhanh.",
        failureMode:
          "Các tệp L0 chưa compact và tombstone cũ làm phình to khuếch đại đọc và không gian.",
        tuningTip:
          "Đính kèm Bloom filter cho từng SSTable để tránh đọc đĩa với các key không tồn tại trong L0/L1.",
      },
    },
    quiz: {
      "lsm-q1": {
        conceptTag: "Đường ghi",
        question:
          "Vì sao LSM-Tree hấp thụ thông lượng chèn key ngẫu nhiên cao nhanh hơn một B-Tree cập nhật tại chỗ truyền thống?",
        options: {
          a: {
            text: "Lệnh ghi được nối tuần tự vào WAL và chèn vào MemTable có thứ tự trong RAM, rồi gom flush tuần tự các SSTable đã sắp xếp xuống đĩa thay vì ghi đè trang ngẫu nhiên.",
          },
          b: {
            text: "LSM-Tree bỏ qua hoàn toàn việc ghi xuống đĩa và giữ mãi dữ liệu trên RAM bay hơi.",
            whyWrong:
              "LSM-Tree ghi cả WAL lẫn SSTable xuống đĩa để đảm bảo tính bền vững.",
          },
          c: {
            text: "LSM-Tree cấm các key dài hơn 4 byte.",
            whyWrong: "LSM-Tree xử lý các key byte dài tùy ý.",
          },
          d: {
            text: "LSM-Tree không thực hiện bất kỳ thao tác I/O đĩa nền nào sau khi flush.",
            whyWrong:
              "Compaction nền thực hiện lượng I/O đĩa đáng kể theo thời gian.",
          },
        },
        explanation:
          "Ghi nối tuần tự vào WAL + gom flush đã sắp xếp loại bỏ các thao tác đọc-sửa-ghi trang B-Tree 4–16 KB ngẫu nhiên lúc nạp dữ liệu.",
      },
      "lsm-q2": {
        conceptTag: "Tombstones",
        question:
          "LSM-Tree xóa một key đang nằm trong một L1 SSTable bất biến bằng cách nào?",
        options: {
          a: {
            text: "Bằng cách ghi thêm một dấu Tombstone vào MemTable; các mục cũ hơn trong SSTable bị che khuất khi đọc và được dọn vật lý sau này trong quá trình compaction.",
          },
          b: {
            text: "Bằng cách mở tệp L1 SSTable tại chỗ và cắt bỏ các byte ở giữa.",
            whyWrong: "SSTable tuyệt đối bất biến một khi đã được ghi.",
          },
          c: {
            text: "Bằng cách xóa một bit trong Bloom filter toàn cục.",
            whyWrong: "Xóa bit Bloom gây ra âm tính giả cho các key khác.",
          },
          d: {
            text: "Bằng cách khởi động lại máy chủ database.",
            whyWrong: "Khởi động lại không xóa các dòng dữ liệu.",
          },
        },
        explanation:
          "Tombstone chỉ ghi nối thêm giúp bảo toàn tính bất biến và ghi tuần tự cho tới khi compaction gộp xuống tới tầng đáy.",
      },
      "lsm-q3": {
        conceptTag: "Chiến lược Compaction",
        question:
          "Leveled Compaction so với Size-Tiered Compaction như thế nào?",
        options: {
          a: {
            text: "Leveled Compaction giữ khuếch đại không gian và đọc chặt hơn nhờ các tầng không chồng lấn với đánh đổi write amplification cao hơn; Size-Tiered giảm write amplification nhưng tăng khuếch đại không gian/đọc.",
          },
          b: {
            text: "Size-Tiered Compaction triệt tiêu write amplification xuống còn 0.0x.",
            whyWrong:
              "Ngay cả Size-Tiered compaction vẫn phải ghi lại tệp qua các tier (WA > 1x).",
          },
          c: {
            text: "Leveled Compaction lưu dữ liệu lộn xộn không cần sắp xếp key.",
            whyWrong: "Mọi SSTable trong cả hai chiến lược đều được sắp xếp theo key.",
          },
          d: {
            text: "Size-Tiered Compaction không thể xử lý thao tác xóa.",
            whyWrong:
              "Cả hai đều xử lý tombstone khi gộp; STCS chỉ giữ dung lượng lâu hơn trước khi gộp các tier lớn.",
          },
        },
        explanation:
          "Điều này thể hiện Phỏng đoán RUM (RUM Conjecture): các storage engine đánh đổi lẫn nhau giữa khuếch đại Đọc (Read), Cập nhật/Ghi (Update) và Bộ nhớ/Không gian (Memory/Space).",
      },
      "lsm-q4": {
        conceptTag: "Write Amplification",
        question:
          "Một ứng dụng ghi 100 MB key logic, còn storage engine ghi 100 MB vào WAL, 100 MB khi flush L0 và 600 MB qua các lượt compaction. Write Amplification là bao nhiêu?",
        options: {
          a: {
            text: "`8.0x` (`800 MB vật lý / 100 MB logic`).",
          },
          b: {
            text: "`0.125x` (`100 MB / 800 MB`).",
            whyWrong:
              "Write amplification bằng số byte vật lý chia cho số byte logic, nên luôn >= 1.",
          },
          c: {
            text: "`1.0x` vì số byte WAL không được tính.",
            whyWrong:
              "Mọi thao tác ghi lưu trữ vật lý (WAL, flush, compaction) đều góp phần làm mòn SSD và tiêu tốn I/O.",
          },
          d: {
            text: "`6.0x` không tính các lượt flush.",
            whyWrong: "Tổng lượng ghi vật lý bằng 100 + 100 + 600 = 800 MB.",
          },
        },
        explanation:
          "Write amplification = tổng byte đĩa vật lý đã ghi / byte người dùng logic đã ghi = 800 / 100 = 8.0x.",
      },
      "lsm-q5": {
        conceptTag: "Nghẽn L0",
        question:
          "Vì sao một truy vấn đọc có thể phải kiểm tra *tất cả* L0 SSTable ngay cả khi Bloom filter cho qua, trong khi ở L1 chỉ kiểm tra tối đa một tệp?",
        options: {
          a: {
            text: "L0 SSTable đến từ các đợt flush MemTable độc lập nên có dải key chồng lấn, còn các tệp L1 đã được compact thành các dải key rời rạc không chồng lấn.",
          },
          b: {
            text: "Các tệp L1 SSTable không được sắp xếp.",
            whyWrong: "Tất cả các SSTable đều đã được sắp xếp.",
          },
          c: {
            text: "Các tệp L0 dùng UDP thay vì file descriptor.",
            whyWrong: "Đọc lưu trữ cục bộ là I/O tệp, không phải UDP.",
          },
          d: {
            text: "L1 bỏ qua các tombstone.",
            whyWrong: "L1 bảo toàn tombstone cho tới đợt compaction ở tầng đáy.",
          },
        },
        explanation:
          "Các dải không chồng lấn ở tầng L1+ cho phép tìm kiếm nhị phân chọn đúng một SSTable ứng viên duy nhất phủ key mục tiêu.",
      },
    },
    realWorldUseCases: [
      {
        system: "RocksDB (Meta / CockroachDB / Kafka Streams)",
        scenario:
          "Cung cấp state store key-value nhúng thông lượng cao và storage engine phân tán với Leveled Compaction + Bloom filter theo từng SSTable.",
        whyItFits:
          "Duy trì tốc độ nạp tuần tự cao và lưu trữ nén có thứ tự trong khi vẫn giữ thao tác đọc điểm nhanh.",
      },
      {
        system: "Apache Cassandra & ScyllaDB",
        scenario:
          "Cung cấp các chiến lược Size-Tiered, Leveled và Time-Window Compaction trên các phân vùng phân tán.",
        whyItFits:
          "Workload ghi nối thêm kiểu time-series dùng Time-Window Compaction để hủy cả SSTable hết hạn gọn gàng mà không tạo bão tombstone.",
      },
    ],
    tradeOffs: {
      pros: [
        "Biến các lệnh ghi ngẫu nhiên thành ghi tuần tự vào WAL + MemTable + flush SSTable theo lô để đạt thông lượng ghi vượt trội.",
        "Các SSTable bất biến đã sắp xếp nén rất chặt với độ phân mảnh không gian thấp hơn so với các trang B-Tree lấp đầy một phần.",
      ],
      cons: [
        "Compaction nền tạo ra Write Amplification và các đợt tăng vọt I/O SSD/CPU định kỳ (compaction stall).",
        "Đọc điểm và range scan có thể phải kiểm tra nhiều SSTable và tombstone nếu thiếu Bloom filter và tinh chỉnh hợp lý.",
      ],
      useWhen:
        "Workload ghi nhiều, thiên về ghi nối thêm/time-series hoặc lưu tập dữ liệu KV nén dung lượng lớn trên SSD.",
      avoidWhen:
        "Cần độ trễ đuôi khi đọc cực kỳ ổn định và dễ đoán trên tập dữ liệu nhỏ hay bị cập nhật—khi đó B-Tree lợi thế hơn vì không có xung nhiễu compaction nền.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Xóa dòng trong LSM-Tree giải phóng dung lượng đĩa ngay lập tức.",
        reality:
          "Thao tác xóa ban đầu thực chất *tốn thêm* dung lượng đĩa vì phải ghi một tombstone cho tới khi compaction chạm tới tầng cũ nhất.",
      },
      {
        misconception: "LSM-Tree luôn có write amplification thấp hơn B-Tree.",
        reality:
          "Leveled Compaction chạy gắt trên các cập nhật ngẫu nhiên kích thước nhỏ qua nhiều tầng sâu có thể có write amplification rất lớn (10x–30x).",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Mô hình hóa một MemTable 4 mục, các bản ghi tổng hợp 64-byte và lưu trữ SSTable 3 tầng giản lược (`L0/L1/L2`).",
        "Tombstone bị loại bỏ khi không còn lượt nào ở L2 trở xuống (quy tắc tầng đáy giản lược).",
      ],
      limitations: [
        "Không mô hình hóa chỉ mục khối (block index) của SSTable, tỷ lệ nén zstd/LZ4 hay các luồng giới hạn tốc độ compaction nền.",
        "Đường đọc mô phỏng số lượng bảng phải dò thay vì độ trễ mức dưới micro-giây giữa page-cache và NVMe.",
      ],
      disclaimer:
        "Trình mô phỏng LSM-Tree phục vụ học tập minh họa MemTable, SSTable, tombstone và các đánh đổi khuếch đại.",
    },
    keyTakeaways: [
      "LSM-Tree đệm lệnh ghi trong WAL + RAM MemTable có thứ tự và flush ra các SSTable bất biến đã sắp xếp.",
      "Thao tác xóa ghi thêm tombstone; không gian được thu hồi bất đồng bộ trong quá trình compaction nền.",
      "Leveled compaction tối ưu hiệu quả đọc/không gian; Size-Tiered ưu tiên write amplification thấp hơn.",
    ],
    references: {
      "ref-lsm-1996": {
        title: "The Log-Structured Merge-Tree (LSM-Tree)",
        note: "Bài báo nền tảng giới thiệu cây merge cấu trúc log đa thành phần và phân tích chi phí I/O.",
      },
      "ref-rocksdb-leveled": {
        title: "RocksDB Wiki — Leveled Compaction",
        note: "Giải thích chồng lấn L0, tỷ lệ kích thước tầng 10x, write amplification và đánh đổi đọc/không gian.",
      },
    },
  },

  // =========================================================================
  // 72. Write-Ahead Logging
  // =========================================================================
  "t9-72-write-ahead-logging": {
    title: "Write-Ahead Logging (Nhật ký ghi trước WAL)",
    subtitle:
      "Độ bền tuần tự, checkpointing, phục hồi sau sự cố kiểu ARIES và các giả định đằng sau fsync",
    summary:
      "Thực thi các thay đổi đã commit và chưa commit qua RAM buffer pool và WAL trên đĩa, mô phỏng mất điện đột ngột khi `fsync` ON vs OFF, và phát lại các bản ghi WAL sau checkpoint mới nhất.",
    learningObjectives: [
      "Giải thích vì sao database ghi nối thêm tuần tự vào Write-Ahead Log trước khi flush ngẫu nhiên các trang dữ liệu bẩn.",
      "Theo dấu cách checkpoint giới hạn thời gian phát lại khi phục hồi và cách phục hồi Redo phát lại các bản ghi WAL đã commit đồng thời loại trừ các chỉnh sửa chưa commit.",
      "Trình bày rõ các giả định lưu trữ bền vững đằng sau `fsync()` (vượt qua OS page cache, sự trung thực của write-cache trên đĩa và checksum).",
    ],
    theorySections: {
      "wal-rule-and-checkpoints": {
        heading: "Quy tắc Write-Ahead, Dirty Pages & Checkpointing",
        summary:
          "Ghi nối thêm tuần tự vào WAL mang lại tính bền vững ACID mà không phải trả độ trễ flush trang dữ liệu ngẫu nhiên ở mỗi lần commit.",
        body: "Cập nhật ngẫu nhiên các trang dữ liệu B-Tree trên đĩa ở mọi lần commit giao dịch sẽ hủy hoại thông lượng. Thay vào đó, các storage engine tuân thủ **Quy tắc Write-Ahead**: trước khi sửa một trang trong **Buffer Pool** trên RAM (hoặc trước khi xác nhận `COMMIT`), engine ghi nối thêm một bản ghi log redo/undo tuần tự vào **Write-Ahead Log (WAL)** trên đĩa. Các trang dữ liệu giữ trạng thái bẩn (dirty) trong RAM và được flush bất đồng bộ ở nền. Định kỳ, một **Checkpoint** sẽ flush các trang buffer bẩn xuống các tệp dữ liệu và ghi nhận `checkpointLsn`—đảm bảo sau khi sập, quá trình phục hồi chỉ cần phát lại các bản ghi WAL có `LSN > checkpointLsn`.",
        keyPoints: [
          "Các bản ghi đã commit (`COMMIT`) trong WAL sau `checkpointLsn` được **Redo** khi khởi động lại để không mất bất kỳ dữ liệu đã commit nào.",
          "Các bản ghi chưa commit (`UNCOMMITTED`) bị rollback / loại trừ để các giao dịch dang dở không bao giờ làm hỏng trạng thái bền vững.",
          "Checkpoint đánh đổi I/O ghi nền lấy thời gian khởi động lại phục hồi sau sự cố có giới hạn.",
        ],
      },
      "wal-fsync-assumptions": {
        heading:
          "Các giả định lưu trữ bền vững: Vì sao `fsync()` quan trọng (và vẫn có thể bị đánh lừa)",
        summary:
          "Tính bền vững phụ thuộc vào việc flush OS page cache, firmware lưu trữ trung thực và mã kiểm tra CRC.",
        body: "Ghi vào tệp qua `write()` chỉ sao chép byte vào **page cache** bay hơi của nhân hệ điều hành trên RAM! Nếu tắt `fsyncOnCommit` (`fsync=off`), lệnh commit trông cực nhanh, nhưng mất điện đột ngột sẽ làm bốc hơi OS page cache—làm mất âm thầm các commit đã xác nhận (`lostCommittedCount > 0`). Ngay cả khi bật `fsync()`, tính bền vững thật sự vẫn dựa trên các giả định phần cứng rõ ràng: (1) hệ điều hành tôn trọng `fsync` / `F_FULLFSYNC` bằng cách đẩy các bộ đệm bay hơi của bộ điều khiển SSD/HDD xuống NAND/đĩa từ, (2) lỗi ghi rách trang (torn partial page write) được bảo vệ qua **full-page writes** hoặc copy-on-write, và (3) các khung WAL mang **checksum CRC32C** để phát hiện bit-rot âm thầm hoặc phần đuôi bị cắt cụt khi sập.",
        keyPoints: [
          "`write()` != bền vững; cần có `fsync()` (hoặc `fdatasync()` / `O_DIRECT`) để vượt từ RAM của OS sang phương tiện lưu trữ không bay hơi.",
          "Group Commit gom nhiều giao dịch đồng thời vào một lời gọi `fsync()` duy nhất để khấu hao độ trễ flush đĩa.",
          "Các SSD phổ thông có bộ nhớ đệm ghi bay hơi không trung thực có thể làm mất dữ liệu đã xác nhận `fsync` khi mất điện đột ngột nếu thiếu tụ điện bảo vệ mất nguồn (PLP).",
        ],
      },
    },
    visualization: {
      stepLabels: [
        "Ghi lệnh commit & chưa commit vào RAM + WAL",
        "Kiểm tra độ bền khi fsync ON vs OFF",
        "Mô phỏng sự cố Mất điện đột ngột",
        "Phát lại WAL sau Checkpoint LSN",
      ],
      challengeTargetSummary:
        "Khi fsync ON, thực hiện một lệnh ghi đã commit, kích hoạt Power Loss Crash và phục hồi chính xác trạng thái đã commit qua WAL replay.",
    },
    guidedSteps: {
      "wal-step-1": {
        title: "Thực thi các lệnh ghi Đã commit & Chưa commit",
        instruction:
          "Đảm bảo `fsync: ON` đang bật, nhấn `Commit Write (acct-1=$150)` và `Uncommitted Write (acct-2=$999)`.",
        recommendedAction: "Nhấn cả hai nút ghi trong khi giữ `fsync: ON`.",
        observationPrompt:
          "Cả hai trang chuyển sang `(dirty)` trong RAM Buffer Pool trong khi `Disk Data Pages` vẫn giữ `$100` và `$200`; `Durable WAL entries` tăng lên `2`.",
      },
      "wal-step-2": {
        title: "Mô phỏng Mất điện đột ngột",
        instruction:
          "Nhấn `Simulate Power Loss Crash` trước khi chạy một checkpoint.",
        recommendedAction: "Nhấn `Simulate Power Loss Crash`.",
        observationPrompt:
          "Volatile RAM Buffer Pool biến mất hoàn toàn, nhưng `Lost TXs` vẫn giữ `0` vì WAL đã được fsync.",
      },
      "wal-step-3": {
        title: "Khởi động lại & Phát lại WAL",
        instruction:
          "Nhấn `Restart & Replay WAL` để tái dựng các trang đĩa từ các bản ghi WAL bền vững.",
        recommendedAction:
          "Nhấn `Restart & Replay WAL` và kiểm tra `Disk Data Pages`.",
        observationPrompt:
          "`page:acct-1` phục hồi về `$150` (Redo giao dịch đã commit), còn `$999` chưa commit trên `page:acct-2` KHÔNG được áp dụng (`$200`).",
      },
    },
    experiments: {
      "wal-exp-fsync-off": {
        title: "Mất dữ liệu đã xác nhận khi fsync ở trạng thái OFF",
        hypothesis:
          "Đặt `fsync: OFF`, thực hiện một Committed Write rồi làm sập trước Checkpoint sẽ làm mất vĩnh viễn lệnh ghi đã commit đó.",
        controlsToAdjust: [
          "Reset",
          "Chuyển fsync: OFF",
          "Commit Write",
          "Simulate Power Loss Crash",
          "Restart & Replay WAL",
        ],
        expectedObservation:
          "Bản ghi đã commit nằm trong `Volatile OS cache` và bay hơi khi sập (`Lost TXs: 1`); `page:acct-1` lùi lại về `$100`!",
        takeaway:
          "Tắt `fsync` đánh đổi tính bền vững ACID lấy tốc độ ghi thô—chỉ chấp nhận được khi dữ liệu có thể dựng lại hoặc được sao chép ở nơi khác.",
      },
      "wal-exp-checkpoint": {
        title: "Checkpointing giới hạn khối lượng phát lại WAL",
        hypothesis:
          "Chạy `Run Checkpoint` trước khi sập sẽ flush gọn các trang RAM bẩn xuống đĩa và đẩy `Checkpoint LSN` lên để lần phục hồi sau phát lại 0 bản ghi cũ.",
        controlsToAdjust: [
          "Commit Write",
          "Run Checkpoint",
          "Simulate Power Loss Crash",
          "Restart & Replay WAL",
        ],
        expectedObservation:
          "Các trang dữ liệu trên đĩa đã giữ sẵn `$150` trước khi sập, và quá trình phát lại xử lý 0 bản ghi trước checkpoint.",
        takeaway:
          "Checkpoint thường xuyên cắt giảm RTO khởi động lại database sau sự cố, đổi lại bằng chi phí ghi đĩa nền định kỳ.",
      },
    },
    failureScenarios: {
      "wal-fail-unfsynced-loss": {
        title: "Mất dữ liệu trong Page-Cache bay hơi khi mất điện",
        trigger:
          "`fsync=off` (hoặc bộ điều khiển đĩa nói dối về việc flush cache) theo sau bởi kernel panic hoặc cúp điện đột ngột.",
        impact:
          "Các giao dịch đã báo thành công cho client biến mất vĩnh viễn sau khi khởi động lại, vi phạm tính Bền vững (Durability) của ACID.",
        mitigation:
          "Giữ `fsync=on` (`fullfsync` trên macOS/RAID có pin dự phòng/NVMe PLP) và dùng Group Commit để giữ thông lượng cao.",
      },
      "wal-fail-disk-full": {
        title: "Đầy phân vùng WAL làm tắc nghẽn Checkpoint & Lệnh ghi",
        trigger:
          "Một replication slot bị kẹt hoặc tắt checkpointing khiến các tệp WAL cũ không thể được tái chế.",
        impact:
          "Đĩa WAL đầy 100%, làm đứng toàn bộ lệnh ghi của database và có nguy cơ tắt máy không an toàn.",
        mitigation:
          "Giám sát dung lượng đĩa WAL, đặt giới hạn giữ log cho replication slot (`max_slot_wal_keep_size`) và tinh chỉnh chu kỳ checkpoint.",
      },
    },
    challenge: {
      title: "Chứng minh độ bền WAL & Phục hồi sau sự cố",
      prompt:
        "Giữ `fsync: ON`, thực hiện một Committed Write, mô phỏng Power Loss Crash và chạy `Restart & Replay WAL` để dữ liệu đã commit phục hồi nguyên vẹn.",
      hints: [
        "Kiểm tra `fsync: ON` đang bật trước khi nhấn `Commit Write (acct-1=$150)`.",
        "Nhấn `Simulate Power Loss Crash`, rồi nhấn `Restart & Replay WAL`.",
      ],
      successMessage:
        "Đã xác minh phục hồi WAL! Các giao dịch đã commit sống sót qua mất RAM trong khi các sửa đổi chưa commit vẫn bị loại trừ.",
    },
    nodeExplanations: {
      "wal-log": {
        label: "Disk WAL tuần tự",
        role: "Nhật ký chỉ ghi nối thêm lưu các khung `(LSN, txId, key, afterValue, committed)` theo thứ tự.",
        healthyBehavior:
          "Lưu bền vững các khung đã commit qua `fsync()` trước khi báo thành công cho bên gọi.",
        failureMode:
          "Nếu tắt `fsync`, các bản ghi nằm trong OS cache bay hơi và biến mất khi mất điện.",
        tuningTip:
          "Dùng Group Commit (`commit_delay`) để gộp một lần `fsync()` cho hàng chục lệnh commit đồng thời.",
      },
      "buffer-pool": {
        label: "RAM Buffer Pool",
        role: "Bộ nhớ đệm trang trong RAM giữ các trang dữ liệu nóng và đánh dấu trang đã sửa là `(dirty)` cho tới khi checkpoint.",
        healthyBehavior:
          "Phục vụ đọc/ghi RAM tốc độ cao và flush các trang bẩn bất đồng bộ tại các mốc checkpoint.",
        failureMode:
          "Toàn bộ buffer pool biến mất tức thì khi mất điện đột ngột hoặc nhận `SIGKILL`.",
        tuningTip:
          "Cân chỉnh kích thước `shared_buffers` cùng độ trải đều checkpoint (`checkpoint_completion_target`) để tránh nghẽn I/O.",
      },
    },
    quiz: {
      "wal-q1": {
        conceptTag: "Quy tắc Write-Ahead",
        question:
          "Quy tắc 'Write-Ahead' yêu cầu điều gì trước khi một trang dữ liệu bẩn được phép flush—hoặc trước khi một lệnh commit được xác nhận?",
        options: {
          a: {
            text: "Bản ghi log tương ứng mô tả thay đổi phải được ghi bền vững (`fsync`) xuống WAL trước.",
          },
          b: {
            text: "Tất cả các trang chỉ mục B-Tree phải được viết lại theo thứ tự chữ cái trên mỗi lần ghi.",
            whyWrong:
              "Viết lại toàn bộ chỉ mục mỗi lần ghi sẽ đi ngược lại hoàn toàn mục đích của WAL tuần tự.",
          },
          c: {
            text: "OS page cache phải bị tắt trên toàn hệ thống cho mọi ứng dụng.",
            whyWrong:
              "Database quản lý độ bền thông qua các lệnh `fsync`/`O_DIRECT` có chủ đích trên các tệp WAL và dữ liệu.",
          },
          d: {
            text: "Client phải lưu một bản sao trang database trong `localStorage` của trình duyệt.",
            whyWrong:
              "Độ bền được đảm bảo bởi WAL phía server lưu trữ.",
          },
        },
        explanation:
          "Đảm bảo bản ghi WAL đã bền vững trước khi ghi đè trang bẩn hoặc xác nhận commit cho phép thực hiện cả Redo (cho thay đổi đã commit) lẫn Undo (cho thay đổi chưa commit).",
      },
      "wal-q2": {
        conceptTag: "fsync vs write",
        question:
          "Vì sao tắt `fsync()` có thể làm các giao dịch đã xác nhận biến mất khi mất điện dù lệnh `write()` đã thành công?",
        options: {
          a: {
            text: "Lệnh `write()` chuẩn chỉ chép dữ liệu vào RAM nhân hệ điều hành bay hơi (OS page cache); thiếu `fsync()`, các bộ đệm bẩn có thể chưa chạm tới đĩa vật lý trước khi cúp điện.",
          },
          b: {
            text: "`write()` mã hóa dữ liệu bằng các khóa hết hạn sau mỗi giây.",
            whyWrong:
              "Đây là bộ đệm bay hơi của OS, không phải hết hạn khóa mã hóa.",
          },
          c: {
            text: "Cúp điện làm đảo ngược chiều các số thứ tự LSN.",
            whyWrong:
              "LSN vẫn tăng đơn điệu; các bộ đệm RAM chưa flush đơn giản là biến mất.",
          },
          d: {
            text: "Checkpoint tự động xóa các tệp dữ liệu trên đĩa khi `fsync=off`.",
            whyWrong:
              "Checkpoint thực hiện flush dữ liệu, dù các lệnh ghi chưa fsync vẫn dễ tổn thương trước khi được flush.",
          },
        },
        explanation:
          "Chỉ một lệnh đẩy tường minh (`fsync`/`fdatasync`) mới chỉ thị cho OS và bộ điều khiển đĩa lưu các lệnh ghi đang đệm xuống phương tiện không bay hơi.",
      },
      "wal-q3": {
        conceptTag: "Vai trò Checkpoint",
        question: "Mục đích chính của các WAL Checkpoint định kỳ là gì?",
        options: {
          a: {
            text: "Flush các trang bẩn trong buffer-pool xuống tệp dữ liệu để khi phục hồi sau sự cố chỉ cần phát lại các bản ghi WAL sau `checkpointLsn` và tái chế các tệp WAL cũ.",
          },
          b: {
            text: "Loại bỏ hoàn toàn nhu cầu dùng WAL.",
            whyWrong:
              "Checkpoint chỉ chạy định kỳ (ví dụ vài phút một lần); WAL bảo vệ mọi lệnh commit ở khoảng giữa.",
          },
          c: {
            text: "Chuyển các giao dịch đã commit ngược lại thành trạng thái chưa commit.",
            whyWrong: "Checkpoint lưu bền vững các trang bẩn đã commit.",
          },
          d: {
            text: "Chạy bầu chọn leader trên các HTTP load balancer.",
            whyWrong:
              "Checkpoint là ranh giới phục hồi cục bộ của storage engine.",
          },
        },
        explanation:
          "Nếu không có checkpoint, việc phát lại nhiều năm WAL khi khởi động lại sẽ mất hàng giờ và làm cạn dung lượng đĩa.",
      },
      "wal-q4": {
        conceptTag: "Phục hồi Uncommitted",
        question:
          "Trong lúc phục hồi sau sự cố, nếu một giao dịch chưa commit (`tx-2`) đã sửa một trang buffer trước khi sập, quá trình phục hồi phải đảm bảo điều gì?",
        options: {
          a: {
            text: "Các thay đổi từ `tx-2` bị loại trừ / hoàn tác (Undo) để các lệnh ghi dang dở chưa commit không bao giờ trở nên bền vững.",
          },
          b: {
            text: "`tx-2` bị ép commit để không lãng phí công sức.",
            whyWrong:
              "Tự động commit các giao dịch bị hủy/đang dở sẽ vi phạm tính Nguyên tử (Atomicity).",
          },
          c: {
            text: "Toàn bộ các giao dịch đã commit trước đó cũng bị xóa sạch.",
            whyWrong:
              "Các giao dịch đã commit vẫn giữ nguyên độ bền thông qua Redo.",
          },
          d: {
            text: "Database bị khóa chỉ đọc vĩnh viễn.",
            whyWrong:
              "Khi Redo/Undo hoàn tất, dịch vụ đọc/ghi bình thường tiếp tục chạy lại.",
          },
        },
        explanation:
          "Phục hồi ARIES đảm bảo tính Nguyên tử (không lệnh ghi dở dang chưa commit nào tồn tại) và tính Bền vững (mọi lệnh ghi đã commit đều sống sót).",
      },
      "wal-q5": {
        conceptTag: "Group Commit",
        question:
          "PostgreSQL, RocksDB và MySQL đạt thông lượng commit cao mà không cần tắt `fsync()` bằng cách nào?",
        options: {
          a: {
            text: "Group Commit: gom các bản ghi WAL của nhiều luồng đồng thời vào một lần ghi tuần tự + lời gọi hệ thống `fsync()` duy nhất.",
          },
          b: {
            text: "Chỉ chạy `fsync()` một lần mỗi tháng.",
            whyWrong:
              "Flush hàng tháng sẽ làm mất hàng tuần dữ liệu đã commit nếu sập.",
          },
          c: {
            text: "Lưu WAL bên trong các bản ghi DNS TXT.",
            whyWrong:
              "WAL nằm trên khối lưu trữ cục bộ hoặc nhân bản tốc độ cao.",
          },
          d: {
            text: "Tắt toàn bộ các chỉ mục của database.",
            whyWrong: "Chỉ mục không quyết định cơ chế gom nhóm `fsync`.",
          },
        },
        explanation:
          "Khấu hao một lần `fsync()` trên hàng chục writer đồng thời giúp giữ nguyên độ bền chặt chẽ đồng thời mở rộng TPS.",
      },
    },
    realWorldUseCases: [
      {
        system: "PostgreSQL WAL (`pg_wal`) & Streaming Replication",
        scenario:
          "Dùng các phân đoạn WAL tuần tự cho phục hồi sự cố kiểu ARIES cục bộ, khôi phục tại thời điểm (PITR) và sao chép luồng tới các máy standby.",
        whyItFits:
          "Một nhật ký tuần tự thống nhất vừa đảm bảo độ bền ACID cục bộ vừa gửi các thay đổi trang vật lý giống hệt nhau tới các replica.",
      },
      {
        system: "SQLite WAL Mode (`PRAGMA journal_mode=WAL`)",
        scenario:
          "Ghi nối thêm lệnh ghi vào tệp `-wal` riêng để các luồng đọc đồng thời đọc được snapshot nhất quán mà không chặn luồng ghi.",
        whyItFits:
          "Cải thiện mức độ đồng thời và tốc độ ghi tuần tự trong khi vẫn giữ trọn vẹn an toàn khi sập.",
      },
    ],
    tradeOffs: {
      pros: [
        "Chuyển các lượt flush trang dữ liệu ngẫu nhiên thành ghi nối thêm WAL tuần tự nhanh chóng trong khi vẫn bảo toàn Durability và Atomicity của ACID.",
        "Cho phép giới hạn RTO phục hồi sau sự cố thông qua checkpoint định kỳ và hỗ trợ sao chép/PITR.",
      ],
      cons: [
        "Mỗi lệnh commit bền vững phải chờ độ trễ `fsync()` trừ khi được gom nhóm qua Group Commit.",
        "Các phân đoạn WAL tiêu tốn thêm dung lượng đĩa và băng thông ghi cho tới khi checkpoint tái chế các log cũ.",
      ],
      useWhen:
        "Bất kỳ database giao dịch, state machine đồng thuận (Raft log) hoặc broker bền vững nào phải sống sót qua sự cố sập tiến trình/mất điện đột ngột.",
      avoidWhen:
        "Các tầng cache tạm thời thuần túy (như tầng cache Redis bay hơi) nơi dựng lại dữ liệu RAM bị mất từ database gốc nhanh và rẻ hơn việc ghi log xuống đĩa.",
    },
    commonMisconceptions: [
      {
        misconception:
          "Gọi `write()` xuống một tệp đồng nghĩa dữ liệu đã an toàn trên đĩa nếu mất điện sau đó 10 ms.",
        reality:
          "`write()` chỉ đưa byte vào RAM page cache của OS; nếu thiếu `fsync()`, mất điện sẽ xóa sạch các bộ đệm chưa được flush.",
      },
      {
        misconception: "WAL làm database chậm đi vì phải ghi gấp đôi.",
        reality:
          "Ghi nối thêm tuần tự vào WAL nhanh hơn hàng bậc so với việc flush đồng bộ ngẫu nhiên các trang B-Tree 8 KB trên mỗi lần commit.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Giả định `fsyncOnCommit = true` thực sự flush bộ nhớ đệm của bộ điều khiển đĩa (không có write-back cache phần cứng nói dối khi thiếu pin/PLP) và bản ghi WAL không bị lỗi hỏng checksum âm thầm.",
        "Mô hình hóa phục hồi chỉ dùng Redo với các bản ghi chưa commit bị loại trừ thay vì đầy đủ ARIES STEAL/NO-FORCE Undo CLR.",
      ],
      limitations: [
        "Không mô phỏng gom nhóm Group Commit, phục hồi trang rách 16 KB (`full_page_writes`) hay kiểm tra checksum CRC32C.",
        "Buffer pool mô hình hóa 2 trang logic thay vì loại bỏ trang theo LRU clock-sweep.",
      ],
      disclaimer:
        "Trình mô phỏng phục hồi WAL phục vụ học tập; các database thực tế còn phải phòng chống lỗi rách trang, disk cache không trung thực và hỏng phân đoạn WAL.",
    },
    keyTakeaways: [
      "Quy tắc Write-Ahead đảm bảo việc ghi nối thêm WAL tuần tự bền vững luôn đi trước thao tác flush trang dữ liệu bẩn và xác nhận commit.",
      "Checkpoint flush gọn các trang RAM bẩn xuống đĩa để giới hạn thời gian phát lại WAL sau khi sập.",
      "Độ bền thật sự phụ thuộc vào việc `fsync()` vượt qua OS page cache cộng với các giả định lưu trữ phần cứng trung thực.",
    ],
    references: {
      "ref-aries-1992": {
        title:
          "ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging",
        note: "Bài báo phục hồi ARIES nền tảng định nghĩa các pha Analysis, Redo và Undo cùng LSN và checkpoint.",
      },
      "ref-pg-wal-docs": {
        title: "PostgreSQL Documentation: Reliability and the Write-Ahead Log",
        note: "Giải thích các phân đoạn WAL, checkpoint, cam kết độ bền fsync và full-page writes.",
      },
    },
  },
};
