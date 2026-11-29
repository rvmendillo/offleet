import java.util.*;
// EXPECT: compile error
public class E29Switch {
    static int f(int x) { switch (x) { case 1: case 1: return 1; } return 0; }
    public static void main(String[] args) { }
}
