import java.util.*;
// EXPECT: compile error
public class E10FinalReassign {
    static void f() { final int a = 1; a = 2; }
    public static void main(String[] args) { }
}
